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

export async function onRequest(context: Context): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = (url.searchParams.get('path') ?? '').trim();

  if (!path.startsWith('/materials/') || path.length > 240) {
    return json({ error: 'invalid path' }, 400);
  }
  if (!env.DB) {
    return json({ error: 'counter unavailable' }, 503);
  }

  try {
    if (request.method === 'POST') {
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
