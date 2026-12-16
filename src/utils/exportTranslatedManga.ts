import type { MangaFontStyle, MangaPageItem } from '../types/manga.types.ts';
import { computeBubbleLayout, getFontFamilyCss } from './bubbleGeometry.ts';
import { toSafeFileName } from './smartTitle.ts';

function loadCrossOriginImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể tải ảnh trang truyện để xuất file.'));
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function renderPageToJpegDataUrl(
  page: MangaPageItem,
  fontStyle: MangaFontStyle
): Promise<string> {
  const img = await loadCrossOriginImage(page.displayUrl);
  const maxWidth = 1200;
  const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');

  ctx.drawImage(img, 0, 0, w, h);

  const fontCss = getFontFamilyCss(fontStyle);

  for (const bubble of page.bubbles) {
    if (bubble.hidden) continue;
    const layout = computeBubbleLayout(bubble, w, h);
    const bx = (layout.leftPercent / 100) * w;
    const by = (layout.topPercent / 100) * h;
    const bw = (layout.widthPercent / 100) * w;
    const bh = (layout.heightPercent / 100) * h;

    const bg = bubble.fillColor || (bubble.isDarkBackground ? '#14161F' : '#FFFFFF');
    const fg = bubble.textColor || (bubble.isDarkBackground ? '#F8FAFC' : '#0F172A');

    ctx.save();
    ctx.fillStyle = bg;
    ctx.shadowColor = bg;
    ctx.shadowBlur = 8;

    if (bubble.regionType === 'bubble') {
      ctx.beginPath();
      ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(bx, by, bw, bh);
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let fontSize = Math.max(11, layout.fontSizePx);
    const padW = Math.max(20, bw * 0.86);
    let lines: string[] = [];

    // Shrink font slightly if text exceeds bubble height
    for (let attempt = 0; attempt < 5; attempt += 1) {
      ctx.font = `700 ${fontSize}px ${fontCss}`;
      lines = wrapCanvasText(ctx, bubble.translatedText, padW);
      if (lines.length * fontSize * 1.24 <= bh * 0.92 || fontSize <= 10) break;
      fontSize = Math.max(10, fontSize * 0.88);
    }

    const lineHeight = fontSize * 1.24;
    const totalH = lines.length * lineHeight;
    let startY = by + bh / 2 - totalH / 2 + lineHeight / 2;

    for (const line of lines) {
      ctx.fillText(line, bx + bw / 2, startY);
      startY += lineHeight;
    }
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function exportChapterAsOfflineHtml(
  title: string,
  pages: MangaPageItem[],
  fontStyle: MangaFontStyle,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const renderedDataUrls: string[] = [];

  for (let i = 0; i < pages.length; i += 1) {
    const dataUrl = await renderPageToJpegDataUrl(pages[i], fontStyle);
    renderedDataUrls.push(dataUrl);
    onProgress?.(i + 1, pages.length);
  }

  const safeTitle = escapeHtml(title);
  const imagesHtml = renderedDataUrls
    .map(
      (src, idx) =>
        `<figure class="page"><figcaption>Trang ${idx + 1} / ${renderedDataUrls.length}</figcaption><img src="${src}" alt="Trang ${idx + 1}" loading="lazy" /></figure>`
    )
    .join('\n');

  const htmlDoc = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle} — MangaFlow Offline</title>
<style>
  body { margin: 0; background: #0a0b10; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; }
  header { position: sticky; top: 0; background: rgba(10,11,16,.9); backdrop-filter: blur(8px); padding: 14px 20px; border-bottom: 1px solid rgba(255,255,255,.1); text-align: center; }
  h1 { margin: 0; font-size: 16px; color: #fbbf24; }
  main { max-width: 820px; margin: 20px auto 60px; padding: 0 12px; display: flex; flex-direction: column; gap: 24px; }
  figure { margin: 0; }
  figcaption { font-size: 12px; color: #94a3b8; margin-bottom: 6px; text-align: center; }
  img { width: 100%; height: auto; display: block; border-radius: 10px; box-shadow: 0 10px 30px rgba(0,0,0,.5); }
</style>
</head>
<body>
  <header><h1>${safeTitle}</h1></header>
  <main>${imagesHtml}</main>
</body>
</html>`;

  const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `${toSafeFileName(title)}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}
