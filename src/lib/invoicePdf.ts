import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

/**
 * 請求書シート要素をオフスクリーンの A4 幅コンテナへ複製し、
 * 1ページの PDF ファイルとして直接ダウンロードする。
 */
export async function downloadInvoicePdf(
  sourceElement: HTMLElement,
  filename: string
): Promise<void> {
  // レイアウト確定とフォント読み込みを待機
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
    'width:794px; min-height:auto; background:#ffffff; color:#0f172a; padding:42px 46px; border:none; border-radius:0; box-shadow:none; box-sizing:border-box;';

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    // 2フレーム待ってクローンDOMのレイアウトを確定させる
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
    const margin = 8; // mm
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;

    const aspect = img.width / img.height;
    let renderW = maxW;
    let renderH = renderW / aspect;

    // 縦がA4の1ページに収まらない場合は自動縮小して必ず1ページに収める
    if (renderH > maxH) {
      renderH = maxH;
      renderW = renderH * aspect;
    }

    const offsetX = (pageWidth - renderW) / 2;
    const offsetY = margin;

    pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');

    const blob = pdf.output('blob');
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
  } finally {
    host.remove();
  }
}
