// PDF.js, loaded only when a page shows a PDF (it is large). Used by the PDF reader on the website and by the
// floor-plan tool in the dashboard.
let loading = null;

export function pdfLib() {
  loading ||= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([lib, worker]) => {
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    return lib;
  });
  return loading;
}

export async function openPdf(url) {
  const lib = await pdfLib();
  return lib.getDocument({ url, isEvalSupported: false }).promise;
}

/** Draws one page on a new canvas, `width` CSS pixels wide. */
export async function renderPage(doc, number, width, ratio = Math.min(globalThis.devicePixelRatio || 1, 2)) {
  const page = await doc.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: (width / base.width) * ratio });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return canvas;
}
