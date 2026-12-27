import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { library } from './database';
import type { DocItem } from '../types';

export async function loadPdf(blob: Blob) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
}

async function render(blob: Blob, pdf: boolean, page: number, limit: number) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable.');
  if (!pdf) {
    const image = await createImageBitmap(blob);
    try {
      const scale = Math.min(1, limit / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return { canvas, pages: 1 };
    } finally {
      image.close();
    }
  }
  const task = await loadPdf(blob);
  try {
    const document = await task.promise;
    const sheet = await document.getPage(page);
    const { width, height } = sheet.getViewport({ scale: 1 });
    const viewport = sheet.getViewport({ scale: limit / Math.max(width, height) });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await sheet.render({ canvas, viewport }).promise;
    return { canvas, pages: document.numPages };
  } finally {
    await task.destroy();
  }
}

export async function importFile(file: File) {
  const ext = file.name.split('.').pop()?.toLowerCase();
  const mime = new Map([['pdf','application/pdf'], ['png','image/png'], ['jpg','image/jpeg'],
    ['jpeg','image/jpeg'], ['webp','image/webp']]).get(ext ?? '');
  if (!mime || !file.size) throw new Error('Choose a non-empty PDF, PNG, JPEG or WebP file.');
  const blob = file.slice(0, file.size, mime);
  const pdf = ext === 'pdf';
  const { canvas, pages } = await render(blob, pdf, 1, 192);
  const thumbnail = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(result => result ? resolve(result) : reject(new Error('Thumbnail failed.')), 'image/webp', 0.8)
  );
  return library.save(file.name, blob, pdf ? 'pdf' : 'image', pages, thumbnail);
}

export async function preview(file: DocItem, page: number) {
  return (await render(await library.read(file.id), file.type === 'pdf', page, 1800)).canvas;
}

export async function pageImage(fileId: string, page: number) {
  const { canvas } = await render(await library.read(fileId), true, page, 2800);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error('Could not prepare this page.')), 'image/png',
  ));
}

export async function download(file: DocItem) {
  const url = URL.createObjectURL(await library.read(file.id));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
