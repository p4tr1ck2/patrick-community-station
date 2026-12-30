import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.15;
const MAX_FIT_WIDTH = 880;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface PageView {
  num: number;
  page: any;
  wrapper: HTMLDivElement;
  skeleton: HTMLDivElement;
  canvas: HTMLCanvasElement | null;
  textLayerDiv: HTMLDivElement | null;
  textLayer: { cancel: () => void } | null;
  renderTask: { cancel: () => void; promise: Promise<void> } | null;
  rendered: boolean;
  rendering: boolean;
}

interface ThumbView {
  num: number;
  btn: HTMLButtonElement;
  frame: HTMLElement;
  done: boolean;
}

class PdfReader {
  private root: HTMLElement;
  private src: string;
  private scroll: HTMLElement;
  private pagesEl: HTMLElement;
  private thumbsEl: HTMLElement;
  private pageInput: HTMLInputElement;
  private pageCountEl: HTMLElement;
  private zoomLabel: HTMLElement;
  private prevBtn: HTMLButtonElement;
  private nextBtn: HTMLButtonElement;
  private sidebarBtn: HTMLButtonElement;
  private fullscreenBtn: HTMLButtonElement;
  private zoomInBtn: HTMLButtonElement;
  private zoomOutBtn: HTMLButtonElement;
  private fitBtn: HTMLButtonElement;
  private loadingOverlay: HTMLElement;
  private errorOverlay: HTMLElement;
  private errorMessage: HTMLElement;

  private pdf: pdfjsLib.PDFDocumentProxy | null = null;
  private pages: PageView[] = [];
  private thumbs: ThumbView[] = [];
  private zoom = 1;
  private baseWidth = 800;
  private currentPage = 1;
  private generation = 0;
  private rafPending = false;
  private resizeTimer: number | undefined;
  private lastWidth = window.innerWidth;
  private storageKey: string;
  private reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(root: HTMLElement) {
    this.root = root;
    this.src = root.dataset.src ?? '';
    this.storageKey = `shiyi:reader:${root.dataset.key ?? this.src}`;

    this.scroll = this.pick('[data-role="scroll"]');
    this.pagesEl = this.pick('[data-role="pages"]');
    this.thumbsEl = this.pick('[data-role="thumbs"]');
    this.pageInput = this.pick('[data-role="page-input"]');
    this.pageCountEl = this.pick('[data-role="page-count"]');
    this.zoomLabel = this.pick('[data-role="zoom-label"]');
    this.loadingOverlay = this.pick('[data-role="loading"]');
    this.errorOverlay = this.pick('[data-role="error"]');
    this.errorMessage = this.pick('[data-role="error-message"]');

    this.prevBtn = this.pick('[data-action="prev"]');
    this.nextBtn = this.pick('[data-action="next"]');
    this.sidebarBtn = this.pick('[data-action="toggle-sidebar"]');
    this.fullscreenBtn = this.pick('[data-action="fullscreen"]');
    this.zoomInBtn = this.pick('[data-action="zoom-in"]');
    this.zoomOutBtn = this.pick('[data-action="zoom-out"]');
    this.fitBtn = this.pick('[data-action="fit-width"]');

    this.setSidebar(window.innerWidth >= 1024);
    this.bindEvents();
    this.load();
  }

  private pick<T extends Element>(selector: string): T {
    const el = this.root.querySelector<T>(selector);
    if (!el) throw new Error(`[pdf-reader] 缺少元素 ${selector}`);
    return el;
  }

  private bindEvents() {
    this.sidebarBtn.addEventListener('click', () => {
      this.setSidebar(this.root.classList.contains('sidebar-hidden'));
    });

    this.prevBtn.addEventListener('click', () => this.goToPage(this.currentPage - 1));
    this.nextBtn.addEventListener('click', () => this.goToPage(this.currentPage + 1));

    this.zoomInBtn.addEventListener('click', () => this.changeZoom(ZOOM_STEP));
    this.zoomOutBtn.addEventListener('click', () => this.changeZoom(-ZOOM_STEP));
    this.fitBtn.addEventListener('click', () => this.setZoom(1));

    this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());

    this.pageInput.addEventListener('focus', () => this.pageInput.select());
    this.pageInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.commitPageInput();
        this.pageInput.blur();
      }
    });
    this.pageInput.addEventListener('change', () => this.commitPageInput());

    this.thumbsEl.addEventListener('click', (event) => {
      const target = event.target as HTMLElement;
      const btn = target.closest<HTMLButtonElement>('.thumb');
      if (!btn) return;
      const num = Number(btn.dataset.page);
      if (!Number.isFinite(num)) return;
      this.goToPage(num);
      if (window.innerWidth < 980) this.setSidebar(false);
    });

    this.scroll.addEventListener('scroll', () => this.onScroll(), { passive: true });

    this.root.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        this.goToPage(this.currentPage - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        this.goToPage(this.currentPage + 1);
      } else if (event.key === '+' || event.key === '=') {
        this.changeZoom(ZOOM_STEP);
      } else if (event.key === '-' || event.key === '_') {
        this.changeZoom(-ZOOM_STEP);
      }
    });

    document.addEventListener('fullscreenchange', () => {
      const active = document.fullscreenElement === this.root;
      this.root.classList.toggle('is-fullscreen', active);
      this.fullscreenBtn.setAttribute('aria-label', active ? '退出全屏' : '全屏');
      this.fullscreenBtn.setAttribute('title', active ? '退出全屏' : '全屏');
      window.setTimeout(() => {
        if (this.pdf) this.layout(true);
      }, 80);
    });

    window.addEventListener('resize', () => {
      if (!this.pdf) return;
      const width = window.innerWidth;
      if (width === this.lastWidth) return;
      this.lastWidth = width;
      window.clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => {
        if (this.pdf) this.layout(true);
      }, 140);
    });
  }

  private async load() {
    try {
      const origin = window.location.origin;
      const loadingTask = pdfjsLib.getDocument({
        url: this.src,
        cMapUrl: `${origin}/pdfjs-assets/cmaps/`,
        cMapPacked: true,
        standardFontDataUrl: `${origin}/pdfjs-assets/standard_fonts/`,
        wasmUrl: `${origin}/pdfjs-assets/wasm/`,
      });
      const pdf = await loadingTask.promise;
      this.pdf = pdf;

      this.pageCountEl.textContent = String(pdf.numPages);

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const wrapper = document.createElement('div');
        wrapper.className = 'pdf-page';
        wrapper.dataset.page = String(i);
        wrapper.style.aspectRatio = `${base.width} / ${base.height}`;
        const skeleton = document.createElement('div');
        skeleton.className = 'page-skeleton';
        wrapper.appendChild(skeleton);
        this.pagesEl.appendChild(wrapper);
        this.pages.push({
          num: i,
          page,
          wrapper,
          skeleton,
          canvas: null,
          textLayerDiv: null,
          textLayer: null,
          renderTask: null,
          rendered: false,
          rendering: false,
        });
      }

      this.root.classList.remove('is-loading');
      this.root.classList.add('is-ready');
      this.loadingOverlay.hidden = true;

      this.layout(false);
      this.buildThumbs();

      const hashMatch = window.location.hash.match(/page=(\d+)/);
      let saved = 0;
      try {
        saved = parseInt(localStorage.getItem(this.storageKey) ?? '', 10) || 0;
      } catch {
        /* ignore */
      }
      const initial = clamp(Number(hashMatch?.[1]) || saved || 1, 1, pdf.numPages);
      this.goToPage(initial, { instant: true, save: false });
      this.syncPageUI(initial, false);

      window.setTimeout(() => {
        this.renderThumbs();
      }, 60);
    } catch (error) {
      console.error('[pdf-reader] 加载 PDF 失败', error);
      this.showError();
    }
  }

  private showError() {
    this.root.classList.remove('is-loading', 'is-ready');
    this.root.classList.add('is-error');
    this.loadingOverlay.hidden = true;
    this.errorOverlay.hidden = false;
    this.errorMessage.textContent = '可能是文件不存在、网络中断，或浏览器不支持该 PDF。你仍然可以直接下载原文件。';
    [this.prevBtn, this.nextBtn, this.zoomInBtn, this.zoomOutBtn, this.fitBtn, this.sidebarBtn, this.fullscreenBtn].forEach(
      (btn) => (btn.disabled = true),
    );
  }

  private setSidebar(open: boolean) {
    this.root.classList.toggle('sidebar-hidden', !open);
    this.sidebarBtn.classList.toggle('is-active', open);
    this.sidebarBtn.setAttribute('aria-pressed', String(open));
    if (this.pdf) {
      window.requestAnimationFrame(() => {
        this.layout(true);
        this.syncThumbActive();
      });
    }
  }

  private pageTop(view: PageView): number {
    return this.pagesEl.offsetTop + view.wrapper.offsetTop;
  }

  private getAnchor(): { page: number; ratio: number } | null {
    const view = this.pages[this.currentPage - 1];
    if (!view || !view.wrapper.offsetHeight) return null;
    return {
      page: view.num,
      ratio: (this.scroll.scrollTop - this.pageTop(view)) / view.wrapper.offsetHeight,
    };
  }

  private restoreAnchor(anchor: { page: number; ratio: number } | null) {
    if (!anchor) return;
    const view = this.pages[anchor.page - 1];
    if (!view) return;
    const top = this.pageTop(view) + anchor.ratio * view.wrapper.offsetHeight;
    this.scroll.scrollTop = Math.max(0, top);
  }

  private computeBaseWidth(): number {
    const style = window.getComputedStyle(this.scroll);
    const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    const available = Math.max(220, this.scroll.clientWidth - padX);
    return Math.min(available, MAX_FIT_WIDTH);
  }

  private layout(preserveAnchor: boolean) {
    if (!this.pdf || this.pages.length === 0) return;
    const anchor = preserveAnchor ? this.getAnchor() : null;

    this.baseWidth = this.computeBaseWidth();
    const width = Math.round(this.baseWidth * this.zoom);

    let changed = false;
    for (const view of this.pages) {
      const aspect = this.getAspect(view);
      const h = Math.round(width * aspect);
      if (view.wrapper.dataset.cssWidth !== String(width)) changed = true;
      view.wrapper.style.width = `${width}px`;
      view.wrapper.style.height = `${h}px`;
      view.wrapper.dataset.cssWidth = String(width);
    }

    if (changed) {
      this.resetRendering();
      this.restoreAnchor(anchor);
    }

    this.zoomLabel.textContent = `${Math.round(this.zoom * 100)}%`;
    this.zoomInBtn.disabled = this.zoom >= ZOOM_MAX - 0.001;
    this.zoomOutBtn.disabled = this.zoom <= ZOOM_MIN + 0.001;
    this.fitBtn.classList.toggle('is-active', Math.abs(this.zoom - 1) < 0.001);
    this.renderVisible();
    this.updateCurrentPageFromScroll();
  }

  private aspects = new WeakMap<PageView, number>();

  private getAspect(view: PageView): number {
    let aspect = this.aspects.get(view);
    if (!aspect) {
      const base = view.page.getViewport({ scale: 1 });
      aspect = base.height / base.width;
      this.aspects.set(view, aspect);
      view.wrapper.dataset.aspect = String(aspect);
    }
    return aspect;
  }

  private resetRendering() {
    this.generation++;
    for (const view of this.pages) {
      if (view.renderTask) {
        try {
          view.renderTask.cancel();
        } catch {
          /* ignore */
        }
        view.renderTask = null;
      }
      if (view.textLayer) {
        try {
          view.textLayer.cancel();
        } catch {
          /* ignore */
        }
        view.textLayer = null;
      }
      view.textLayerDiv?.remove();
      view.textLayerDiv = null;
      if (view.canvas) {
        view.canvas.width = 0;
        view.canvas.height = 0;
        view.canvas.remove();
        view.canvas = null;
      }
      view.rendered = false;
      view.rendering = false;
      view.wrapper.classList.remove('is-rendered');
    }
  }

  private renderVisible() {
    if (!this.pdf || this.pages.length === 0) return;
    const rect = this.scroll.getBoundingClientRect();
    const buffer = Math.max(420, rect.height * 0.7);
    for (const view of this.pages) {
      if (view.rendered || view.rendering) continue;
      const pageRect = view.wrapper.getBoundingClientRect();
      if (pageRect.bottom >= rect.top - buffer && pageRect.top <= rect.bottom + buffer) {
        this.renderPage(view);
      }
    }
  }

  private renderPage(view: PageView) {
    const pdf = this.pdf;
    if (!pdf) return;
    const token = this.generation;
    view.rendering = true;

    const run = async () => {
      try {
        const cssWidth = this.baseWidth * this.zoom;
        const base = view.page.getViewport({ scale: 1 });
        const viewport = view.page.getViewport({ scale: cssWidth / base.width });
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.setAttribute('aria-hidden', 'true');

        const task = view.page.render({
          canvas,
          viewport,
          transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined,
        });
        view.renderTask = task;
        await task.promise;
        if (token !== this.generation) return;

        view.canvas = canvas;
        view.wrapper.insertBefore(canvas, view.skeleton);
        view.rendered = true;
        view.rendering = false;
        view.renderTask = null;
        view.wrapper.classList.add('is-rendered');

        // 文本层：可以选中、复制、使用浏览器页内查找
        this.buildTextLayer(view, viewport, token);
      } catch (error: any) {
        if (token !== this.generation) return;
        if (error?.name === 'RenderingCancelledException') return;
        view.rendering = false;
        view.renderTask = null;
        console.error('[pdf-reader] 页面渲染失败', error);
      }
    };

    void run();
  }

  private async buildTextLayer(view: PageView, viewport: any, token: number) {
    const textDiv = document.createElement('div');
    textDiv.className = 'textLayer';
    textDiv.style.setProperty('--total-scale-factor', String(viewport.scale));
    textDiv.style.setProperty('--scale-factor', String(viewport.scale));

    try {
      const TextLayerCtor = pdfjsLib.TextLayer;
      if (!TextLayerCtor) return;
      const layer = new TextLayerCtor({
        textContentSource: view.page.streamTextContent({
          includeMarkedContent: true,
          disableNormalization: true,
        }),
        container: textDiv,
        viewport,
      });
      view.textLayerDiv = textDiv;
      view.textLayer = layer;
      view.wrapper.appendChild(textDiv);
      await layer.render();
      if (token !== this.generation) {
        textDiv.remove();
      }
    } catch {
      textDiv.remove();
      if (view.textLayerDiv === textDiv) {
        view.textLayerDiv = null;
        view.textLayer = null;
      }
    }
  }

  private buildThumbs() {
    this.thumbsEl.innerHTML = '';
    this.thumbs = this.pages.map((view) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'thumb';
      btn.dataset.page = String(view.num);
      btn.setAttribute('aria-label', `跳转到第 ${view.num} 页`);

      const frame = document.createElement('span');
      frame.className = 'thumb-frame';
      const placeholder = document.createElement('span');
      placeholder.className = 'thumb-placeholder';
      frame.appendChild(placeholder);

      const label = document.createElement('span');
      label.textContent = String(view.num);
      btn.append(frame, label);
      this.thumbsEl.appendChild(btn);
      return { num: view.num, btn, frame, done: false };
    });
    this.syncThumbActive();
  }

  private async renderThumbs() {
    const pdf = this.pdf;
    if (!pdf) return;
    for (const thumb of this.thumbs) {
      if (thumb.done) continue;
      try {
        const view = this.pages[thumb.num - 1];
        if (!view) continue;
        const base = view.page.getViewport({ scale: 1 });
        const viewport = view.page.getViewport({ scale: 132 / base.width });
        const outputScale = 2;
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        await view.page.render({
          canvas,
          viewport,
          transform: [outputScale, 0, 0, outputScale, 0, 0],
        }).promise;
        if (this.pdf !== pdf) return;
        thumb.frame.replaceChildren(canvas);
        thumb.done = true;
      } catch {
        /* 缩略图失败不影响主阅读器 */
      }
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }

  private syncThumbActive() {
    const activeIndex = this.currentPage - 1;
    this.thumbs.forEach((thumb) => {
      thumb.btn.classList.toggle('is-active', thumb.num === this.currentPage);
    });
    const active = this.thumbs[activeIndex];
    if (active && !this.root.classList.contains('sidebar-hidden')) {
      const target = active.btn.offsetTop - this.thumbsEl.clientHeight / 2 + active.btn.offsetHeight / 2;
      this.thumbsEl.scrollTo({ top: Math.max(0, target), behavior: this.reduceMotion ? 'auto' : 'smooth' });
    }
  }

  private syncPageUI(page: number, save: boolean) {
    this.pageInput.value = String(page);
    this.prevBtn.disabled = page <= 1;
    this.nextBtn.disabled = page >= this.pages.length;
    this.syncThumbActive();
    if (save) {
      try {
        localStorage.setItem(this.storageKey, String(page));
      } catch {
        /* ignore */
      }
      try {
        window.history.replaceState(null, '', `#page=${page}`);
      } catch {
        /* ignore */
      }
    }
  }

  private onScroll() {
    if (this.rafPending) return;
    this.rafPending = true;
    window.requestAnimationFrame(() => {
      this.rafPending = false;
      this.renderVisible();
      this.updateCurrentPageFromScroll();
    });
  }

  private updateCurrentPageFromScroll() {
    if (this.pages.length === 0) return;
    const marker = this.scroll.scrollTop + Math.min(this.scroll.clientHeight * 0.35, 300);
    let current = 1;
    for (const view of this.pages) {
      if (this.pageTop(view) <= marker) current = view.num;
      else break;
    }
    if (this.scroll.scrollTop + this.scroll.clientHeight >= this.scroll.scrollHeight - 2) {
      current = this.pages.length;
    }
    if (current !== this.currentPage) {
      this.currentPage = current;
      this.syncPageUI(current, true);
    }
  }

  private goToPage(page: number, options: { instant?: boolean; save?: boolean } = {}) {
    if (!this.pdf || this.pages.length === 0) return;
    const target = clamp(Math.round(page), 1, this.pages.length);
    const view = this.pages[target - 1];
    const top = Math.max(0, this.pageTop(view) - 10);
    const instant = options.instant ?? false;
    this.scroll.scrollTo({
      top,
      behavior: instant || this.reduceMotion ? 'auto' : 'smooth',
    });
    this.currentPage = target;
    this.syncPageUI(target, options.save ?? true);
    if (instant) {
      this.scroll.scrollTop = top;
      this.renderVisible();
      this.updateCurrentPageFromScroll();
    } else {
      // 平滑滚动可能不会立刻触发 scroll 事件，稍后补一次确保页面已渲染
      window.setTimeout(() => {
        this.renderVisible();
        this.updateCurrentPageFromScroll();
      }, 320);
    }
  }

  private commitPageInput() {
    const value = parseInt(this.pageInput.value, 10);
    if (!Number.isFinite(value)) {
      this.pageInput.value = String(this.currentPage);
      return;
    }
    this.goToPage(value);
  }

  private changeZoom(delta: number) {
    this.setZoom(this.zoom + delta);
  }

  private setZoom(value: number) {
    if (!this.pdf) return;
    const next = clamp(Math.round(value * 100) / 100, ZOOM_MIN, ZOOM_MAX);
    if (Math.abs(next - this.zoom) < 0.001) {
      this.zoomLabel.textContent = `${Math.round(this.zoom * 100)}%`;
      return;
    }
    this.zoom = next;
    this.layout(true);
  }

  private toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void this.root.requestFullscreen?.();
    }
  }
}

export function initPdfReaders() {
  document.querySelectorAll<HTMLElement>('[data-pdf-reader]').forEach((root) => {
    if (root.dataset.readerReady === '1') return;
    root.dataset.readerReady = '1';
    try {
      new PdfReader(root);
    } catch (error) {
      console.error('[pdf-reader] 初始化失败', error);
    }
  });
}
