interface D1Statement {
  bind(...values: unknown[]): {
    run(): Promise<unknown>;
    first<T = Record<string, unknown>>(): Promise<T | null>;
  };
}

interface D1Database {
  prepare(query: string): D1Statement;
}

interface Env {
  DB: D1Database;
}

interface Context {
  request: Request;
  env: Env;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });

/** 同一实例、同一 IP 每分钟最多计数次数（仅内存，不写 D1） */
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const rateBuckets = new Map<string, number[]>();
let lastSweep = 0;

function hitRateLimit(ip: string): boolean {
  const now = Date.now();
  if (now - lastSweep > RATE_LIMIT_WINDOW_MS) {
    lastSweep = now;
    for (const [key, stamps] of rateBuckets) {
      if (!stamps.some((t) => now - t < RATE_LIMIT_WINDOW_MS)) rateBuckets.delete(key);
    }
  }
  const recent = (rateBuckets.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  return false;
}

/** 只接受来自本站页面的写请求 */
function isSameOrigin(request: Request, url: URL): boolean {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'none') return false;

  const source = request.headers.get('Origin') ?? request.headers.get('Referer');
  if (!source) return false;
  try {
    return new URL(source).host.toLowerCase() === url.host.toLowerCase();
  } catch {
    return false;
  }
}

export async function onRequest(context: Context): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = (url.searchParams.get('path') ?? '').trim();

  if (!/^\/materials\/[A-Za-z0-9._-]+\/?$/.test(path) || path.length > 240) {
    return json({ error: 'invalid path' }, 400);
  }
  if (!env.DB) {
    return json({ error: 'counter unavailable' }, 503);
  }

  try {
    if (request.method === 'POST') {
      if (request.headers.get('X-PCS-Views') !== '1' || !isSameOrigin(request, url)) {
        return json({ error: 'forbidden' }, 403);
      }
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (hitRateLimit(ip)) {
        return json({ error: 'too many requests' }, 429);
      }
      await env.DB.prepare(
        `INSERT INTO views (path, count, updated_at)
         VALUES (?, 1, datetime('now'))
         ON CONFLICT(path) DO UPDATE SET count = count + 1, updated_at = datetime('now')`,
      )
        .bind(path)
        .run();
      const row = await env.DB.prepare('SELECT count FROM views WHERE path = ?').bind(path).first<{ count: number }>();
      return json({ path, count: Number(row?.count ?? 0) });
    }

    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT count FROM views WHERE path = ?').bind(path).first<{ count: number }>();
      return json({ path, count: Number(row?.count ?? 0) });
    }

    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, POST' } });
  } catch (error) {
    console.error('[views]', error);
    return json({ error: 'counter unavailable' }, 503);
  }
}
