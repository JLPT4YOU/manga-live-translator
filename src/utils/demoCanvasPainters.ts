export function drawSpeechOval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tailToX: number,
  tailToY: number,
  fill = '#FFFFFF'
) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 3.5;

  ctx.beginPath();
  ctx.moveTo(cx - 14, cy + ry * 0.6);
  ctx.lineTo(tailToX, tailToY);
  ctx.lineTo(cx + 16, cy + ry * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCharacterSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  accent: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-95, 140);
  ctx.quadraticCurveTo(-75, 35, 0, 35);
  ctx.quadraticCurveTo(75, 35, 95, 140);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-36, 42);
  ctx.lineTo(36, 42);
  ctx.lineTo(22, 82);
  ctx.lineTo(-22, 82);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.arc(0, -12, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(-52, -16);
  ctx.lineTo(-64, -52);
  ctx.lineTo(-32, -48);
  ctx.lineTo(-24, -76);
  ctx.lineTo(2, -56);
  ctx.lineTo(28, -78);
  ctx.lineTo(36, -48);
  ctx.lineTo(64, -46);
  ctx.lineTo(48, -10);
  ctx.quadraticCurveTo(15, -36, -52, -16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-24, -14, 15, 5);
  ctx.fillRect(10, -14, 15, 5);
  ctx.beginPath();
  ctx.arc(-16, -5, 4, 0, Math.PI * 2);
  ctx.arc(17, -5, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-8, 16);
  ctx.lineTo(10, 14);
  ctx.stroke();

  ctx.restore();
}
