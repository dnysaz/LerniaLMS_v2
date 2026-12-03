import type { InvoiceDetail } from "@/lib/api";

export function invoiceNumber(
  id: string,
  issuedAt?: string | null,
): string {
  const date = issuedAt ? new Date(issuedAt) : new Date();
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  // Deterministic 4-digit suffix so the number stays the same on the page,
  // in the PDF and after a reload.
  const seed = id.replace(/[^a-f0-9]/gi, "").slice(-6);
  const random = String(parseInt(seed || "0", 16) % 10000).padStart(4, "0");

  return `LLMS-INV-${day}-${month}-${year}-${random}`;
}

export function rupiah(value: number): string {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

/**
 * Render the invoice page itself to a PDF. This keeps the PDF pixel-identical
 * to the on-screen preview (same theme, logo, spacing and typography) instead
 * of drawing a separate, simplified document with jsPDF primitives.
 */
export async function downloadInvoicePdf(
  element: HTMLElement,
  invoice: InvoiceDetail,
): Promise<void> {
  // html2canvas-pro understands the modern colour functions Tailwind v4
  // emits (oklch/color-mix), which the original html2canvas throws on.
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  // Wait one frame so any late layout (fonts/images) settles before capture.
  await new Promise((resolve) => requestAnimationFrame(resolve));

  const canvas = await html2canvas(element, {
    scale: 3,
    backgroundColor: "#ffffff",
    useCORS: true,
    logging: false,
    imageTimeout: 15000,
  });

  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - margin * 2;

  // How many source pixels fit on one PDF page while keeping the aspect ratio.
  const pageCanvasHeight = Math.floor(
    (canvas.width * contentHeight) / contentWidth,
  );

  let offsetY = 0;
  let pageIndex = 0;

  while (offsetY < canvas.height) {
    const sliceHeight = Math.min(pageCanvasHeight, canvas.height - offsetY);

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeight;

    const context = pageCanvas.getContext("2d");
    if (!context) {
      throw new Error("Could not prepare the invoice PDF canvas");
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    context.drawImage(
      canvas,
      0,
      offsetY,
      canvas.width,
      sliceHeight,
      0,
      0,
      canvas.width,
      sliceHeight,
    );

    if (pageIndex > 0) pdf.addPage();
    pdf.addImage(
      pageCanvas.toDataURL("image/png"),
      "PNG",
      margin,
      margin,
      contentWidth,
      (sliceHeight * contentWidth) / canvas.width,
      undefined,
      "FAST",
    );

    offsetY += sliceHeight;
    pageIndex += 1;
  }

  pdf.save(`invoice-${invoiceNumber(invoice.id, invoice.issuedAt)}.pdf`);
}
