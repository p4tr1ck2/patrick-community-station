type SearchItem = {
  title: string;
  summary: string;
  tags: string[];
  kind: 'note' | 'translation' | 'material';
  kindLabel: string;
  url: string;
  date: string;
  extra: string;
};

let indexPromise: Promise<SearchItem[]> | null = null;

function loadIndex(): Promise<SearchItem[]> {
  if (!indexPromise) {
    indexPromise = fetch('/search-index.json')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<SearchItem[]>;
      })
      .catch((error) => {
        indexPromise = null;
        throw error;
      });
  }
  return indexPromise;
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function highlight(text: string, terms: string[]): string {
  let html = escapeHtml(text);
  if (terms.length === 0) return html;
  const pattern = new RegExp(`(${terms.map((t) => escapeRegExp(escapeHtml(t))).join('|')})`, 'gi');
  return html.replace(pattern, '<mark>$1</mark>');
}

function skeletonHtml(): string {
  return Array.from({ length: 3 })
    .map(
      () => `
      <div class="search-hit search-skeleton" aria-hidden="true">
        <span class="search-hit-top"><span class="sk-line sk-xs"></span></span>
        <span class="sk-line sk-title"></span>
        <span class="sk-line sk-sub"></span>
      </div>`,
    )
    .join('');
}

interface SearchController {
  show: () => void;
  hide: () => void;
  focus: () => void;
  ensure: () => void;
}

function createController(root: HTMLElement): SearchController | null {
  const input = root.querySelector<HTMLInputElement>('[data-search-input]');
  const panel = root.querySelector<HTMLElement>('[data-search-results]');
  if (!input || !panel) return null;

  let items: SearchItem[] | null = null;
  let loading = false;
  let failed = false;
  let hits: HTMLAnchorElement[] = [];
  let activeIndex = -1;
  let renderTimer: number | undefined;

  const show = () => {
    panel.hidden = false;
    root.classList.add('is-open');
  };
  const hide = () => {
    panel.hidden = true;
    root.classList.remove('is-open');
    activeIndex = -1;
  };

  const go = (href: string) => {
    window.location.href = href;
  };

  const render = () => {
    if (loading) {
      panel.innerHTML = skeletonHtml();
      hits = [];
      return;
    }
    if (failed) {
      panel.innerHTML = '<div class="search-empty">搜索暂不可用</div>';
      hits = [];
      return;
    }
    if (!items) return;

    const query = input.value.trim();
    const terms = query.split(/\s+/).filter(Boolean);
    const lowerTerms = terms.map((t) => t.toLowerCase());
    let list: SearchItem[];
    let heading = '';

    if (lowerTerms.length === 0) {
      list = items.slice(0, 6);
      heading = '最近更新';
    } else {
      const hay = (item: SearchItem) =>
        `${item.title} ${item.summary} ${item.tags.join(' ')} ${item.extra} ${item.kindLabel}`.toLowerCase();
      const score = (item: SearchItem) => {
        const title = item.title.toLowerCase();
        const meta = `${item.tags.join(' ')} ${item.extra}`.toLowerCase();
        let value = 0;
        if (lowerTerms.every((t) => title.includes(t))) value += 10;
        if (lowerTerms.some((t) => title.startsWith(t))) value += 4;
        if (lowerTerms.some((t) => meta.includes(t) || title.includes(t))) value += 2;
        return value;
      };
      list = items
        .filter((item) => lowerTerms.every((t) => hay(item).includes(t)))
        .sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date))
        .slice(0, 8);
    }

    if (list.length === 0) {
      panel.innerHTML = '<div class="search-empty">未找到相关内容</div>';
      hits = [];
      return;
    }

    panel.innerHTML =
      (heading ? `<div class="search-panel-head">${heading}</div>` : '') +
      list
        .map(
          (item) => `
          <a class="search-hit" href="${escapeHtml(item.url)}">
            <span class="search-hit-top">
              <span class="search-hit-kind">${escapeHtml(item.kindLabel)}</span>
              <time>${escapeHtml(item.date)}</time>
            </span>
            <span class="search-hit-title">${highlight(item.title, terms)}</span>
            ${item.summary ? `<span class="search-hit-summary">${highlight(item.summary, terms)}</span>` : ''}
          </a>`,
        )
        .join('');
    hits = Array.from(panel.querySelectorAll<HTMLAnchorElement>('.search-hit'));
    activeIndex = -1;
  };

  const ensure = () => {
    if (items || loading) return;
    if (failed && !loading) failed = false;
    loading = true;
    render();
    loadIndex()
      .then((data) => {
        items = data;
        loading = false;
        render();
      })
      .catch((error) => {
        console.error('[search] 索引加载失败', error);
        loading = false;
        failed = true;
        render();
      });
  };

  const moveActive = (delta: number) => {
    if (hits.length === 0) return;
    activeIndex = (activeIndex + delta + hits.length) % hits.length;
    hits.forEach((hit, index) => hit.classList.toggle('is-active', index === activeIndex));
    hits[activeIndex]?.scrollIntoView({ block: 'nearest' });
  };

  input.addEventListener('focus', () => {
    show();
    ensure();
  });

  input.addEventListener('input', () => {
    show();
    ensure();
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(render, 60);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = hits[activeIndex >= 0 ? activeIndex : 0];
      if (target) go(target.getAttribute('href') ?? target.href);
    } else if (event.key === 'Escape') {
      hide();
      input.blur();
    }
  });

  const form = root.querySelector<HTMLFormElement>('form');
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const target = hits[activeIndex >= 0 ? activeIndex : 0];
    if (target) go(target.getAttribute('href') ?? target.href);
  });

  document.addEventListener('pointerdown', (event) => {
    if (!root.classList.contains('is-open')) return;
    if (!root.contains(event.target as Node)) hide();
  });

  return {
    show,
    hide,
    focus: () => input.focus(),
    ensure,
  };
}

export function initSearch() {
  // 首页等内联搜索框
  document.querySelectorAll<HTMLElement>('[data-search][data-search-mode="inline"]').forEach((root) => {
    createController(root);
  });

  // 全站搜索浮层
  const overlay = document.querySelector<HTMLElement>('[data-search][data-search-mode="overlay"]');
  if (!overlay) return;
  const controller = createController(overlay);
  if (!controller) return;

  let lastTrigger: HTMLElement | null = null;
  let closeTimer: number | undefined;

  const close = (immediate = false) => {
    if (overlay.hidden) return;
    window.clearTimeout(closeTimer);
    document.documentElement.classList.remove('search-open');
    overlay.classList.remove('is-open');
    controller.hide();
    if (immediate) {
      overlay.hidden = true;
    } else {
      closeTimer = window.setTimeout(() => {
        overlay.hidden = true;
      }, 220);
    }
    lastTrigger?.focus?.();
  };

  const open = (trigger: HTMLElement | null) => {
    window.clearTimeout(closeTimer);
    lastTrigger = trigger;
    overlay.hidden = false;
    document.documentElement.classList.add('search-open');
    // 下一帧再加 is-open，确保过渡从初始状态开始
    requestAnimationFrame(() => overlay.classList.add('is-open'));
    controller.show();
    controller.ensure();
    controller.focus();
  };

  overlay.addEventListener('pointerdown', (event) => {
    if (event.target === overlay) close();
  });

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-search-close]')) {
      event.preventDefault();
      close();
      return;
    }
    const trigger = target.closest<HTMLElement>('[data-search-open]');
    if (trigger) {
      event.preventDefault();
      open(trigger);
    }
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
    if (event.key === '/' && !typing && overlay.hidden) {
      event.preventDefault();
      open(null);
    } else if (event.key === 'Escape' && !overlay.hidden) {
      close();
    }
  });

  window.addEventListener('pageshow', () => close(true));
}
