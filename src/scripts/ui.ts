const THEME_KEY = 'shiyi:theme-mode';
type ExplicitTheme = 'light' | 'dark';
const THEME_LABELS: Record<ExplicitTheme, string> = { light: '浅色', dark: '深色' };

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const media = window.matchMedia('(prefers-color-scheme: dark)');

/* ---------- Theme: 默认跟随系统，点击一次切到另一种可见主题，再点回到跟随系统 ---------- */
function readStoredTheme(): ExplicitTheme | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch {
    /* ignore */
  }
  return null;
}

function systemTheme(): ExplicitTheme {
  return media.matches ? 'dark' : 'light';
}

function effectiveTheme(): ExplicitTheme {
  return readStoredTheme() ?? systemTheme();
}

function applyTheme() {
  const stored = readStoredTheme();
  const effective = effectiveTheme();
  root.setAttribute('data-mode', stored ?? 'system');
  root.setAttribute('data-theme', effective);
  root.style.colorScheme = effective;
  const other: ExplicitTheme = effective === 'dark' ? 'light' : 'dark';
  const currentLabel = stored
    ? `${THEME_LABELS[stored]}（手动）`
    : `跟随系统 · 当前${THEME_LABELS[effective]}`;
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-label', `主题：${currentLabel}，点击切换为${THEME_LABELS[other]}`);
    btn.setAttribute('title', `${currentLabel} · 点击切换为${THEME_LABELS[other]}`);
  });
  window.dispatchEvent(new CustomEvent('site:themechange', { detail: { theme: effective } }));
}

function initTheme() {
  applyTheme();
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const current = effectiveTheme();
      const next: ExplicitTheme = current === 'dark' ? 'light' : 'dark';
      try {
        if (next === systemTheme()) localStorage.removeItem(THEME_KEY);
        else localStorage.setItem(THEME_KEY, next);
      } catch {
        /* ignore */
      }
      applyTheme();
    });
  });
  const onSystemChange = () => {
    if (!readStoredTheme()) applyTheme();
  };
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onSystemChange);
  }
}

/* ---------- Header ---------- */
function initHeader() {
  const header = document.querySelector<HTMLElement>('[data-header]');
  if (!header) return;
  const update = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  update();
  window.addEventListener('scroll', update, { passive: true });
}

/* ---------- Mobile navigation overlay ---------- */
function initMobileNav() {
  const toggle = document.querySelector<HTMLButtonElement>('[data-mobile-toggle]');
  const nav = document.getElementById('mobile-nav');
  if (!toggle) return;

  const setOpen = (open: boolean) => {
    document.body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
    if (nav) nav.setAttribute('aria-hidden', String(!open));
  };

  setOpen(false);
  toggle.addEventListener('click', () => setOpen(!document.body.classList.contains('nav-open')));
  document.querySelectorAll('.mobile-nav a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('nav-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 980) setOpen(false);
  });
}

/* ---------- Reading progress ---------- */
function initReadingProgress() {
  const bar = document.querySelector<HTMLElement>('[data-reading-progress] span');
  if (!bar) return;
  let ticking = false;
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${value})`;
    ticking = false;
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
}

/* ---------- Articles filter + sliding indicator ---------- */
function initArticleFilter() {
  const bar = document.querySelector<HTMLElement>('[data-filter-bar]');
  if (!bar) return;
  const buttons = Array.from(bar.querySelectorAll<HTMLButtonElement>('[data-filter]'));
  const indicator = bar.querySelector<HTMLElement>('[data-filter-indicator]');
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-kind-item]'));
  if (!buttons.length) return;

  const allowed = new Set(['all', 'note', 'translation', 'material']);

  const moveIndicator = () => {
    if (!indicator) return;
    const active = buttons.find((btn) => btn.classList.contains('is-active'));
    if (!active) return;
    bar.classList.add('has-indicator');
    indicator.style.setProperty('--indicator-left', `${active.offsetLeft}px`);
    indicator.style.setProperty('--indicator-width', `${active.offsetWidth}px`);
  };

  const apply = (filter: string, updateUrl: boolean) => {
    const value = allowed.has(filter) ? filter : 'all';
    buttons.forEach((btn) => {
      const active = btn.dataset.filter === value;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    items.forEach((item) => {
      item.hidden = value !== 'all' && item.dataset.kindItem !== value;
    });
    if (updateUrl) {
      const url = new URL(window.location.href);
      if (value === 'all') url.searchParams.delete('type');
      else url.searchParams.set('type', value);
      history.replaceState(null, '', url);
    }
    requestAnimationFrame(moveIndicator);
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => apply(btn.dataset.filter ?? 'all', true));
  });

  const initial = new URLSearchParams(window.location.search).get('type') ?? 'all';
  apply(initial, false);
  window.addEventListener('resize', moveIndicator);
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => requestAnimationFrame(moveIndicator));
  }
}

/* ---------- Back to top ---------- */
function initBackToTop() {
  const btn = document.querySelector<HTMLButtonElement>('[data-back-to-top]');
  if (!btn) return;
  const update = () => btn.classList.toggle('is-visible', window.scrollY > 400);
  update();
  window.addEventListener('scroll', update, { passive: true });
  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });
}

/* ---------- Scroll reveal (WOW fadeInUp, native) ---------- */
function initReveal() {
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (!items.length || reduceMotion.matches || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );

  const vh = window.innerHeight;
  items.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < vh * 0.94) {
      el.classList.add('is-entering');
    } else {
      el.classList.add('will-reveal');
      observer.observe(el);
    }
  });
}

/* ---------- Hero slider (fade + Ken Burns + pause) ---------- */
function initHeroSlider() {
  const rootEl = document.querySelector<HTMLElement>('[data-hero-slider]');
  if (!rootEl) return;
  const slides = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-hero-slide]'));
  const dots = Array.from(rootEl.querySelectorAll<HTMLButtonElement>('[data-hero-dot]'));
  const pauseBtn = rootEl.querySelector<HTMLButtonElement>('[data-hero-pause]');
  const currentEl = rootEl.querySelector<HTMLElement>('[data-hero-current]');
  const total = slides.length;
  if (total <= 1) {
    if (pauseBtn) pauseBtn.hidden = true;
    return;
  }

  const INTERVAL = 5500;
  let index = Math.max(0, slides.findIndex((slide) => slide.classList.contains('is-active')));
  let timer: number | undefined;
  let paused = false;
  let hovered = false;
  let focused = false;
  let inView = true;

  const show = (next: number) => {
    const target = ((next % total) + total) % total;
    if (target === index) return;
    index = target;
    slides.forEach((slide, i) => {
      const active = i === index;
      // 重新触发当前 slide 的 Ken Burns 动画
      slide.classList.remove('is-active', 'is-leaving');
      if (active) {
        void slide.offsetWidth;
        slide.classList.add('is-active');
      }
      slide.setAttribute('aria-hidden', String(!active));
      if (active) slide.removeAttribute('inert');
      else slide.setAttribute('inert', '');
    });
    dots.forEach((dot, i) => {
      const active = i === index;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-current', active ? 'true' : 'false');
    });
    if (currentEl) currentEl.textContent = String(index + 1).padStart(2, '0');
  };

  const shouldRun = () => !paused && !hovered && !focused && inView && !reduceMotion.matches;

  const schedule = () => {
    window.clearTimeout(timer);
    if (pauseBtn) pauseBtn.hidden = reduceMotion.matches;
    if (!shouldRun()) return;
    timer = window.setTimeout(() => {
      show(index + 1);
      schedule();
    }, INTERVAL);
  };

  const syncPauseUI = () => {
    if (!pauseBtn) return;
    pauseBtn.classList.toggle('is-paused', paused);
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.setAttribute('aria-label', paused ? '播放轮播' : '暂停轮播');
    pauseBtn.setAttribute('title', paused ? '播放轮播' : '暂停轮播');
  };

  pauseBtn?.addEventListener('click', () => {
    paused = !paused;
    syncPauseUI();
    schedule();
  });

  rootEl.addEventListener('mouseenter', () => {
    hovered = true;
    schedule();
  });
  rootEl.addEventListener('mouseleave', () => {
    hovered = false;
    schedule();
  });
  rootEl.addEventListener('focusin', () => {
    focused = true;
    schedule();
  });
  rootEl.addEventListener('focusout', (event) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !rootEl.contains(next)) {
      focused = false;
      schedule();
    }
  });

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      show(i);
      schedule();
    });
  });

  rootEl.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (event.key === 'ArrowLeft') {
      show(index - 1);
      schedule();
    } else if (event.key === 'ArrowRight') {
      show(index + 1);
      schedule();
    }
  });

  document.addEventListener('visibilitychange', () => {
    inView = !document.hidden;
    schedule();
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting && !document.hidden;
        schedule();
      },
      { threshold: 0.05 },
    );
    io.observe(rootEl);
  }

  // swipe
  const slider = rootEl.querySelector<HTMLElement>('.hero-slider') ?? rootEl;
  let startX = 0;
  let startY = 0;
  let pointerDown = false;
  slider.addEventListener('pointerdown', (event) => {
    if ((event.target as HTMLElement).closest('a, button')) return;
    pointerDown = true;
    startX = event.clientX;
    startY = event.clientY;
  });
  slider.addEventListener('pointerup', (event) => {
    if (!pointerDown) return;
    pointerDown = false;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      show(index + (dx < 0 ? 1 : -1));
      schedule();
    }
  });

  if (typeof reduceMotion.addEventListener === 'function') {
    reduceMotion.addEventListener('change', () => {
      syncPauseUI();
      schedule();
    });
  }

  syncPauseUI();
  schedule();
}

/* ---------- Navigation feedback: progress bar + pressed state before page transition ---------- */
function initNavigationFeedback() {
  const clear = () => root.classList.remove('is-navigating');
  window.addEventListener('pageshow', clear);
  window.addEventListener('popstate', clear);

  document.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href') ?? '';
      if (!href || href.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(href)) return;
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      anchor.classList.add('is-pressed');
      root.classList.add('is-navigating');
      window.setTimeout(clear, 8000);
    },
    { capture: true },
  );
}

import { initSearch } from './search';

export function initUI() {
  initTheme();
  initHeader();
  initMobileNav();
  initReadingProgress();
  initArticleFilter();
  initBackToTop();
  initReveal();
  initHeroSlider();
  initNavigationFeedback();
  initSearch();
}
