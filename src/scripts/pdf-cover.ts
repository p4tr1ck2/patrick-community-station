import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

async function renderCover(host: HTMLElement) {
  if (host.dataset.coverReady === '1' || host.dataset.coverReady === 'loading') return;
  host.dataset.coverReady = 'loading';
  const canvas = host.querySelector('canvas');
  const src = host.dataset.pdfCover;
  if (!canvas || !src) return;
  try {
    const origin = window.location.origin;
    const pdf = await pdfjsLib.getDocument({
      url: src,
      cMapUrl: `${origin}/pdfjs-assets/cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${origin}/pdfjs-assets/standard_fonts/`,
      wasmUrl: `${origin}/pdfjs-assets/wasm/`,
    }).promise;
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const width = Math.max(240, host.clientWidth || 560);
    const viewport = page.getViewport({ scale: width / base.width });
    const outputScale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewport.width * outputScale);
    canvas.height = Math.floor(viewport.height * outputScale);
    canvas.style.aspectRatio = `${base.width} / ${base.height}`;
    await page.render({
      canvas,
      viewport,
      transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined,
    }).promise;
    host.dataset.coverReady = '1';
    host.classList.add('is-ready');
  } catch (error) {
    console.error('[pdf-cover] 封面渲染失败', error);
    host.dataset.coverReady = 'error';
    host.classList.add('is-error');
  }
}

export function initPdfCovers() {
  const hosts = Array.from(document.querySelectorAll<HTMLElement>('[data-pdf-cover]'));
  if (!hosts.length) return;
  if (!('IntersectionObserver' in window)) {
    hosts.forEach(renderCover);
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const host = entry.target as HTMLElement;
        io.unobserve(host);
        renderCover(host);
      }
    },
    { rootMargin: '240px 0px' },
  );
  hosts.forEach((host) => io.observe(host));
}
