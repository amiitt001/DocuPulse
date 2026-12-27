export function updatePages<T>(pages: T[], additions: T[], replace: number | null) {
  if (replace === null) return [...pages, ...additions];
  if (!pages[replace] || additions.length !== 1) throw new Error('Select one replacement page.');
  return pages.map((page, index) => index === replace ? additions[0] : page);
}

export async function scanFile(pages: Blob[], name: string, format: 'pdf' | 'jpg') {
  if (!pages.length) throw new Error('Capture a page before saving.');
  const stem = name.trim().replace(/\.(pdf|jpe?g)$/i, '').trim();
  if (!stem) throw new Error('Enter a scan name.');
  if (format === 'jpg') {
    if (pages.length !== 1) throw new Error('Save multiple pages as a PDF.');
    return new File([pages[0]], stem + '.jpg', { type: 'image/jpeg' });
  }

  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  for (const blob of pages) {
    const image = await pdf.embedJpg(await blob.arrayBuffer());
    const { width, height } = image.scale(842 / Math.max(image.width, image.height));
    const sheet = pdf.addPage([width, height]);
    sheet.drawImage(image, { x: 0, y: 0, width, height });
  }
  const bytes = await pdf.save();
  return new File([new Uint8Array(bytes)], stem + '.pdf', { type: 'application/pdf' });
}
