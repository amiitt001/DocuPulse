import { useEffect, useRef, useState, type RefObject } from 'react';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import { describeError, library } from '../../library/database';
import { loadPdf } from '../../library/media';

interface Props {
  fileId: string;
  filename: string;
  count: number;
  initialPage: number;
  onEditPage: (number: number) => void;
  viewport: RefObject<HTMLDivElement | null>;
  onPageChange: (page: number) => void;
}

export function PdfPages({ fileId, filename, count, viewport, onPageChange, initialPage, onEditPage }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const root = viewport.current!;
    const sheetList = list.current!;
    const pages = sheetList.children;
    const last = pages[pages.length - 1] as HTMLElement;
    if (!last || !pages[initialPage - 1]) return;
    // Leave enough room to bring a short landscape page to the top.
    const sizeTail = () => {
      sheetList.style.paddingBottom = Math.max(0, root.clientHeight - last.offsetHeight) + 'px';
    };
    // Preserve the reading position through zoom, phone rotation and window resizing.
    let layoutWidth = sheetList.clientWidth;
    let anchor = initialPage - 1, fraction = 0;
    const resize = new ResizeObserver(() => {
      sizeTail();
      if (sheetList.clientWidth === layoutWidth) return;
      layoutWidth = sheetList.clientWidth;
      const slot = pages[anchor] as HTMLElement;
      if (slot) root.scrollTop = slot.offsetTop + fraction * slot.offsetHeight;
    });
    resize.observe(sheetList);
    resize.observe(root);
    resize.observe(last);
    sizeTail();
    root.scrollTop = (pages[initialPage - 1] as HTMLElement).offsetTop;
    let disposed = false;
    let task: Awaited<ReturnType<typeof loadPdf>> | undefined;
    let observer: IntersectionObserver | undefined;
    const active = new Map<HTMLElement, () => void>();

    // Page slots retain their measured aspect ratio when a distant canvas is released.
    function mount(slot: HTMLElement, pdf: PDFDocumentProxy) {
      if (active.has(slot)) return;
      const number = Number(slot.dataset.page);
      let cancelled = false;
      let sheet: PDFPageProxy | undefined;
      let render: RenderTask | undefined;
      active.set(slot, () => {
        cancelled = true;
        render?.cancel();
        sheet?.cleanup();
        slot.replaceChildren();
      });

      void (async () => {
        try {
          sheet = await pdf.getPage(number);
          if (cancelled) return;
          const { width, height } = sheet.getViewport({ scale: 1 });
          const before = root.scrollTop;
          const atEnd = before > 0 && root.scrollHeight - root.clientHeight - before <= 1;
          const oldHeight = slot.offsetHeight;
          const above = slot.offsetTop + oldHeight <= before + 1;
          slot.style.aspectRatio = width + ' / ' + height;
          if (slot === last) sizeTail();
          // Layout can clamp scrollTop when a placeholder shrinks. Restore
          // the position using the value captured before changing the ratio.
          if (atEnd) root.scrollTop = root.scrollHeight;
          else if (above) root.scrollTop = before + slot.offsetHeight - oldHeight;
          syncPage();
          const view = sheet.getViewport({ scale: 1800 / Math.max(width, height) });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(view.width);
          canvas.height = Math.ceil(view.height);
          canvas.className = 'absolute inset-0 h-full w-full';
          canvas.setAttribute('aria-label', filename + ' page ' + number);
          render = sheet.render({ canvas, viewport: view });
          await render.promise;
          if (!cancelled) slot.replaceChildren(canvas);
        } catch (err) {
          if (!cancelled) slot.textContent = describeError(err);
        }
      })();
    }

    function syncPage() {
      if (sheetList.clientWidth !== layoutWidth || !pages.length) return;
      // Use the upper part of the viewport as the reading position.
      let low = 0, high = pages.length - 1;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        const slot = pages[mid] as HTMLElement;
        const threshold = Math.min(root.clientHeight, (pages[mid - 1] as HTMLElement).offsetHeight) / 3;
        if (slot.offsetTop <= root.scrollTop + threshold) low = mid;
        else high = mid - 1;
      }
      anchor = low;
      const slot = pages[low] as HTMLElement;
      fraction = (root.scrollTop - slot.offsetTop) / Math.max(1, slot.offsetHeight);
      onPageChange(low + 1);
    }

    async function open() {
      const blob = await library.read(fileId);
      if (disposed) return;
      task = await loadPdf(blob);
      if (disposed) return task.destroy();
      const pdf = await task.promise;
      if (disposed) return;
      observer = new IntersectionObserver(entries => {
        if (disposed) return;
        for (const entry of entries) {
          const slot = entry.target as HTMLElement;
          if (entry.isIntersecting) mount(slot, pdf);
          else {
            active.get(slot)?.();
            active.delete(slot);
          }
        }
      }, { root, rootMargin: '500px 0px' });
      for (const slot of pages) observer.observe(slot);
    }

    root.addEventListener('scroll', syncPage, { passive: true });
    void open().catch(err => { if (!disposed) setError(describeError(err)); });
    return () => {
      disposed = true;
      root.removeEventListener('scroll', syncPage);
      observer?.disconnect();
      resize.disconnect();
      active.forEach(release => release());
      void task?.destroy();
    };
  }, [fileId, filename, count, viewport, onPageChange, initialPage]);

  return (
    <div ref={list} className="relative space-y-3">
      {error ? <p role="alert">{error}</p> : Array.from({ length: count }, (_, i) => (
        <button type="button" key={i} data-page={i + 1} aria-label={`Crop or edit page ${i + 1}`}
          onClick={() => onEditPage(i + 1)} title={`Crop or edit page ${i + 1}`}
          className="relative grid cursor-pointer focus-visible:outline-teal-600 aspect-[1/1.414] w-full place-items-center overflow-hidden rounded-md bg-white text-xs text-zinc-500 shadow-sm empty:before:content-[attr(data-page)]" />
      ))}
    </div>
  );
}
