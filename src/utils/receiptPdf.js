/**
 * Export a rendered Bambino receipt element as a real, multi-page A4 PDF.
 * html2canvas preserves the browser's Arabic shaping/RTL rendering; the
 * canvas is split into page-sized slices so long receipts are not clipped.
 */
export async function createReceiptPdf(element) {
  if (!element) throw new Error('Receipt element is not available');
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#FFFFFF',
    logging: false,
  });
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const margin = 10;
  const pageWidth = 190;
  const pageHeight = 277;
  const sourcePageHeight = Math.max(1, Math.floor((pageHeight / pageWidth) * canvas.width));
  let sourceY = 0;
  let pageIndex = 0;

  while (sourceY < canvas.height) {
    const sliceHeight = Math.min(sourcePageHeight, canvas.height - sourceY);
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeight;
    const context = pageCanvas.getContext('2d');
    if (!context) throw new Error('Unable to render PDF page');
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    context.drawImage(canvas, 0, sourceY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
    if (pageIndex > 0) pdf.addPage();
    const imageHeight = (sliceHeight * pageWidth) / canvas.width;
    pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.94), 'JPEG', margin, margin, pageWidth, imageHeight, undefined, 'FAST');
    sourceY += sliceHeight;
    pageIndex += 1;
  }
  return pdf;
}

export async function downloadReceiptPdf(element, orderId) {
  const pdf = await createReceiptPdf(element);
  pdf.save(`Bambino-Receipt-${orderId}.pdf`);
  return pdf;
}
