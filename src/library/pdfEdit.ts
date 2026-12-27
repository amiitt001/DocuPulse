export async function replacePdfPage(original: Blob, pageNumber: number, jpeg: Blob, filename: string) {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.load(await original.arrayBuffer(), { updateMetadata: false });
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pdf.getPageCount()) {
    throw new Error('Page unavailable.');
  }

  const index = pageNumber - 1;
  const oldPage = pdf.getPage(index);
  const { width, height } = oldPage.getCropBox();
  const image = await pdf.embedJpg(await jpeg.arrayBuffer());
  const size = image.scale(Math.max(width, height) / Math.max(image.width, image.height));
  // Replace only the selected page. Keep the remaining PDF pages in their native format.
  pdf.removePage(index);
  const page = pdf.insertPage(index, [size.width, size.height]);
  page.drawImage(image, { x: 0, y: 0, ...size });
  const name = filename.replace(/\.pdf$/i, '') + ' - edited.pdf';
  return new File([new Uint8Array(await pdf.save())], name, { type: 'application/pdf' });
}
