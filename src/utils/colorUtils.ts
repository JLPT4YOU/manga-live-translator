/** Converts `#rgb`, `#rrggbb` or `rgb(r, g, b)` into `#rrggbb` (for <input type="color">). */
export function cssColorToHex(css: string | undefined, fallback = '#ffffff'): string {
  if (!css) return fallback;
  const rgb = css.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) {
    return `#${[rgb[1], rgb[2], rgb[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
      .join('')}`;
  }
  const hex = css.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!hex) return fallback;
  const h = hex[1];
  return h.length === 3 ? `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`.toLowerCase() : `#${h}`.toLowerCase();
}
