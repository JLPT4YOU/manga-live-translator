import type { MangaPageItem, SpeechBubble } from '../types/manga.types.ts';
import { drawCharacterSilhouette, drawSpeechOval } from '../utils/demoCanvasPainters.ts';

interface DemoPanelSpec {
  pageNumber: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  fallbackBubbles: SpeechBubble[];
}

const DEMO_SPECS: DemoPanelSpec[] = [
  {
    pageNumber: 1,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.fillRect(36, 36, w - 72, 470);
      ctx.strokeRect(36, 36, w - 72, 470);

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 28; i++) {
        ctx.beginPath();
        ctx.moveTo(36 + i * 28, 36);
        ctx.lineTo(w / 2, 340);
        ctx.stroke();
      }

      drawCharacterSilhouette(ctx, 410, 355, 1.35, '#D97706');

      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.fillRect(62, 62, 260, 96);
      ctx.strokeRect(62, 62, 260, 96);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TOKYO — SECTOR 7', 192, 102);
      ctx.fillText('MIDNIGHT GATE', 192, 132);

      drawSpeechOval(ctx, 615, 165, 138, 86, 495, 290, '#FFFFFF');
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText('まさか…！', 615, 145);
      ctx.fillText('結界がもう', 615, 175);
      ctx.fillText('破られたのか！？', 615, 205);

      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.fillRect(36, 536, w - 72, h - 572);
      ctx.strokeRect(36, 536, w - 72, h - 572);

      drawCharacterSilhouette(ctx, 250, 945, 1.45, '#DC2626');
      drawCharacterSilhouette(ctx, 595, 960, 1.3, '#2563EB');

      drawSpeechOval(ctx, 210, 675, 145, 88, 235, 815, '#FFFFFF');
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('下がっていろ！', 210, 655);
      ctx.fillText('こいつは俺が', 210, 685);
      ctx.fillText('食い止める！', 210, 715);

      drawSpeechOval(ctx, 600, 695, 142, 84, 590, 830, '#18181B');
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText("Don't be reckless,", 600, 682);
      ctx.fillText('Ren! We fight together!', 600, 714);
    },
    fallbackBubbles: [
      {
        id: 'demo-p1-b1',
        box_2d: [65, 93, 126, 375],
        originalText: 'TOKYO — SECTOR 7 MIDNIGHT GATE',
        translatedText: 'TOKYO — PHÂN KHU 7: CỔNG BÓNG ĐÊM',
        regionType: 'narration',
        isDarkBackground: false,
      },
      {
        id: 'demo-p1-b2',
        box_2d: [93, 620, 191, 880],
        originalText: 'まさか…！結界がもう破られたのか！？',
        translatedText: 'Không thể nào...! Kết giới đã bị phá vỡ rồi sao!?',
        regionType: 'bubble',
        isDarkBackground: false,
      },
      {
        id: 'demo-p1-b3',
        box_2d: [534, 122, 629, 390],
        originalText: '下がっていろ！こいつは俺が食い止める！',
        translatedText: 'Lùi lại phía sau đi! Tên này cứ để tớ chặn lại!',
        regionType: 'bubble',
        isDarkBackground: false,
      },
      {
        id: 'demo-p1-b4',
        box_2d: [555, 595, 640, 868],
        originalText: "Don't be reckless, Ren! We fight together!",
        translatedText: 'Đừng liều mạng một mình thế, Ren! Chúng ta cùng chiến đấu!',
        regionType: 'bubble',
        isDarkBackground: true,
      },
    ],
  },
  {
    pageNumber: 2,
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.fillRect(36, 36, 365, 500);
      ctx.strokeRect(36, 36, 365, 500);

      ctx.fillStyle = '#DBEAFE';
      ctx.fillRect(425, 36, w - 461, 500);
      ctx.strokeRect(425, 36, w - 461, 500);

      drawCharacterSilhouette(ctx, 215, 395, 1.25, '#DC2626');
      drawCharacterSilhouette(ctx, 605, 395, 1.25, '#2563EB');

      drawSpeechOval(ctx, 218, 155, 140, 82, 215, 290, '#FFFFFF');
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('時間がない！', 218, 145);
      ctx.fillText('一気に決めるぞ！', 218, 178);

      drawSpeechOval(ctx, 602, 158, 138, 82, 602, 290, '#FFFFFF');
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('了解！', 602, 145);
      ctx.fillText('左翼は任せて！', 602, 178);

      ctx.fillStyle = '#1E293B';
      ctx.fillRect(36, 564, w - 72, h - 600);
      ctx.strokeRect(36, 564, w - 72, h - 600);

      const grad = ctx.createRadialGradient(w / 2, 850, 20, w / 2, 850, 260);
      grad.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
      grad.addColorStop(1, 'rgba(30, 41, 59, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(36, 564, w - 72, h - 600);

      drawCharacterSilhouette(ctx, 415, 965, 1.5, '#F59E0B');

      drawSpeechOval(ctx, 235, 690, 152, 84, 345, 840, '#FFFFFF');
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('これが俺たちの', 235, 678);
      ctx.fillText('全力の一撃だ！！', 235, 712);
    },
    fallbackBubbles: [
      {
        id: 'demo-p2-b1',
        box_2d: [93, 137, 174, 395],
        originalText: '時間がない！一気に決めるぞ！',
        translatedText: 'Không còn thời gian đâu! Dứt điểm trong một đòn thôi!',
        regionType: 'bubble',
        isDarkBackground: false,
      },
      {
        id: 'demo-p2-b2',
        box_2d: [95, 607, 176, 861],
        originalText: '了解！左翼は任せて！',
        translatedText: 'Rõ rồi! Cánh trái cứ giao cho tớ!',
        regionType: 'bubble',
        isDarkBackground: false,
      },
      {
        id: 'demo-p2-b3',
        box_2d: [553, 146, 636, 427],
        originalText: 'これが俺たちの全力の一撃だ！！',
        translatedText: 'Đây chính là đòn toàn lực của tụi này!!',
        regionType: 'bubble',
        isDarkBackground: false,
      },
    ],
  },
];

export function createBuiltInDemoPages(): MangaPageItem[] {
  const width = 820;
  const height = 1160;

  return DEMO_SPECS.map((spec, idx) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      spec.draw(ctx, width, height);
    }
    const dataUrl = canvas.toDataURL('image/png');
    return {
      id: `demo-page-${idx + 1}`,
      index: idx,
      originalUrl: dataUrl,
      displayUrl: dataUrl,
      referer: '',
      status: 'idle',
      bubbles: [],
      isDemo: true,
      demoFallbackBubbles: spec.fallbackBubbles,
    };
  });
}
