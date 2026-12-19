import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

/**
 * 請求書シート要素をオフスクリーンの A4 幅コンテナへ複製し、
 * 1ページの PDF Blob を生成して返す。
 */
export async function generateInvoicePdfBlob(
  sourceElement: HTMLElement
): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed; left:-10000px; top:0; width:794px; background:#ffffff; z-index:-1; pointer-events:none;';

  const clone = sourceElement.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.classList.add('invoice-pdf-capture');
  clone.style.cssText =
    'width:794px; min-height:auto; background:#ffffff; color:#000000; padding:0; border:none; border-radius:0; box-shadow:none; box-sizing:border-box;';

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    const dataUrl = await toPng(clone, {
      backgroundColor: '#ffffff',
      pixelRatio: 2,
      cacheBust: true,
      width: 794,
      height: clone.scrollHeight,
    });

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('PDF用画像の生成に失敗しました。'));
      img.src = dataUrl;
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
    const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
    const marginX = 26; // mm（左右の余白を広げてコンテンツ横幅を狭める）
    const marginY = 30; // mm（上部の余白を広めに確保）
    const marginBottom = 18; // mm
    const maxW = pageWidth - marginX * 2;
    const maxH = pageHeight - marginY - marginBottom;

    const aspect = img.width / img.height;
    let renderW = maxW;
    let renderH = renderW / aspect;

    if (renderH > maxH) {
      renderH = maxH;
      renderW = renderH * aspect;
    }

    const offsetX = (pageWidth - renderW) / 2;
    const offsetY = marginY;

    pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');
    return pdf.output('blob');
  } finally {
    host.remove();
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
}

/**
 * スマホ（iOS等）では PDF ファイルのみを共有シートで渡し、アプリのURLが混ざらないようにする。
 * ファイル共有非対応の環境（PC等）では通常のダウンロードを実行する。
 */
export async function deliverPdfBlob(blob: Blob, filename: string): Promise<void> {
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    typeof File === 'function'
  ) {
    const pdfFile = new File([blob], safeName, { type: 'application/pdf' });
    if (navigator.canShare({ files: [pdfFile] })) {
      try {
        await navigator.share({ files: [pdfFile] });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }
  }

  triggerBlobDownload(blob, safeName);
}

/**
 * 請求書シートから 1ページの PDF Blob を生成し、共有またはダウンロードする。
 * 保存用に生成した Blob も返却する。
 */
export async function downloadInvoicePdf(
  sourceElement: HTMLElement,
  filename: string
): Promise<Blob> {
  const blob = await generateInvoicePdfBlob(sourceElement);
  await deliverPdfBlob(blob, filename);
  return blob;
}
