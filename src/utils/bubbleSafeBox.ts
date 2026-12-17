import type { BoundingRect, Box2D } from './bubbleLobePartition.ts';

/**
 * Computes an inscribed safe rectangular layout box [ymin, xmin, ymax, xmax] (0..1000)
 * centered in the deep interior core of `lobeIndex` closest to `fallbackBox`.
 * Never places text outside `lobeIndex`.
 */
export function clampFallbackInsideLobe(
  owner: Int16Array,
  lobeIndex: number,
  dist: Float32Array,
  rect: BoundingRect,
  gw: number,
  gh: number,
  fallbackBox: Box2D
): Box2D {
  const rw = rect.x1 - rect.x0 + 1;
  const rh = rect.y1 - rect.y0 + 1;

  const findBounds = (minD: number) => {
    let minX = rw;
    let maxX = -1;
    let minY = rh;
    let maxY = -1;
    for (let ly = 0; ly < rh; ly += 1) {
      const row = ly * rw;
      for (let lx = 0; lx < rw; lx += 1) {
        const idx = row + lx;
        if (owner[idx] === lobeIndex && dist[idx] >= minD) {
          if (lx < minX) minX = lx;
          if (lx > maxX) maxX = lx;
          if (ly < minY) minY = ly;
          if (ly > maxY) maxY = ly;
        }
      }
    }
    return maxX >= minX && maxY >= minY ? { minX, maxX, minY, maxY } : null;
  };

  const bounds = findBounds(2.2) || findBounds(0.5);
  if (!bounds) return fallbackBox;

  const bw = bounds.maxX - bounds.minX;
  const bh = bounds.maxY - bounds.minY;
  const inX = bw > 8 ? Math.round(bw * 0.08) : 0;
  const inY = bh > 8 ? Math.round(bh * 0.08) : 0;
  const sx0 = bounds.minX + inX;
  const sx1 = Math.max(sx0 + 2, bounds.maxX - inX);
  const sy0 = bounds.minY + inY;
  const sy1 = Math.max(sy0 + 2, bounds.maxY - inY);

  const ymin = Math.max(0, Math.min(1000, Math.round(((rect.y0 + sy0) / gh) * 1000)));
  const ymax = Math.max(ymin + 12, Math.min(1000, Math.round(((rect.y0 + sy1) / gh) * 1000)));
  const xmin = Math.max(0, Math.min(1000, Math.round(((rect.x0 + sx0) / gw) * 1000)));
  const xmax = Math.max(xmin + 12, Math.min(1000, Math.round(((rect.x0 + sx1) / gw) * 1000)));
  return [ymin, xmin, ymax, xmax];
}

export function computeSafeLobeBox(
  owner: Int16Array,
  lobeIndex: number,
  dist: Float32Array,
  rect: BoundingRect,
  gw: number,
  gh: number,
  fallbackBox: Box2D,
  isNarration: boolean
): Box2D {
  const rw = rect.x1 - rect.x0 + 1;
  const rh = rect.y1 - rect.y0 + 1;
  let maxD = 0;
  let lobeArea = 0;
  for (let i = 0; i < owner.length; i += 1) {
    if (owner[i] !== lobeIndex) continue;
    lobeArea += 1;
    if (dist[i] > maxD) maxD = dist[i];
  }
  if (lobeArea < 48 || maxD < 3.5) {
    return clampFallbackInsideLobe(owner, lobeIndex, dist, rect, gw, gh, fallbackBox);
  }

  const coreThresh = maxD * 0.38;
  const visited = new Uint8Array(owner.length);
  const seedLx = ((fallbackBox[1] + fallbackBox[3]) / 2000) * gw - rect.x0;
  const seedLy = ((fallbackBox[0] + fallbackBox[2]) / 2000) * gh - rect.y0;
  let bestCx = -1;
  let bestScore = -Infinity;
  const queue = new Int32Array(owner.length);
  const stepDirs = [-1, 1, -rw, rw];

  for (let i = 0; i < owner.length; i += 1) {
    if (owner[i] !== lobeIndex || dist[i] <= coreThresh || visited[i]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;
    let sumX = 0;
    let sumY = 0;
    let sumW = 0;
    while (head < tail) {
      const cur = queue[head++];
      const lx = cur % rw;
      const ly = (cur - lx) / rw;
      const w = (dist[cur] - coreThresh) * (dist[cur] - coreThresh);
      sumX += lx * w;
      sumY += ly * w;
      sumW += w;
      for (let d = 0; d < 4; d += 1) {
        if ((d === 0 && lx === 0) || (d === 1 && lx === rw - 1)) continue;
        if ((d === 2 && ly === 0) || (d === 3 && ly === rh - 1)) continue;
        const n = cur + stepDirs[d];
        if (!visited[n] && owner[n] === lobeIndex && dist[n] > coreThresh) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }
    if (sumW > 0) {
      const icx = sumX / sumW;
      const icy = sumY / sumW;
      const score = sumW - Math.hypot(icx - seedLx, icy - seedLy) * maxD * 0.4;
      if (score > bestScore) {
        bestScore = score;
        bestCx = icx;
      }
    }
  }

  if (bestCx < 0) return clampFallbackInsideLobe(owner, lobeIndex, dist, rect, gw, gh, fallbackBox);
  const minSafeWall = Math.max(2.6, maxD * (isNarration ? 0.12 : 0.22));
  const spineHalfW = Math.max(2, Math.round(maxD * 0.36));
  const sx0 = Math.max(0, Math.round(bestCx) - spineHalfW);
  const sx1 = Math.min(rw - 1, Math.round(bestCx) + spineHalfW);

  let coreY0 = rh - 1;
  let coreY1 = 0;
  for (let ly = 0; ly < rh; ly += 1) {
    const row = ly * rw;
    for (let lx = sx0; lx <= sx1; lx += 1) {
      if (owner[row + lx] === lobeIndex && dist[row + lx] >= minSafeWall) {
        if (ly < coreY0) coreY0 = ly;
        if (ly > coreY1) coreY1 = ly;
        break;
      }
    }
  }
  if (coreY1 <= coreY0 + 4) {
    return clampFallbackInsideLobe(owner, lobeIndex, dist, rect, gw, gh, fallbackBox);
  }

  const vInset = (coreY1 - coreY0) * (isNarration ? 0.06 : 0.13);
  const safeLy0 = Math.round(coreY0 + vInset);
  const safeLy1 = Math.round(coreY1 - vInset);
  const bandPad = Math.round((safeLy1 - safeLy0) * 0.14);
  const lefts: number[] = [];
  const rights: number[] = [];

  for (let ly = safeLy0 + bandPad; ly <= Math.max(safeLy0 + bandPad, safeLy1 - bandPad); ly += 1) {
    const row = ly * rw;
    let rowL = -1;
    let rowR = -1;
    for (let lx = 0; lx < rw; lx += 1) {
      const idx = row + lx;
      if (owner[idx] !== lobeIndex || dist[idx] < minSafeWall) continue;
      if (lx > 0 && owner[idx - 1] !== -1 && owner[idx - 1] !== lobeIndex) continue;
      if (lx + 1 < rw && owner[idx + 1] !== -1 && owner[idx + 1] !== lobeIndex) continue;
      if (rowL === -1) rowL = lx;
      rowR = lx;
    }
    if (rowL !== -1 && rowR > rowL + 4) {
      lefts.push(rowL);
      rights.push(rowR);
    }
  }
  if (lefts.length === 0) {
    return clampFallbackInsideLobe(owner, lobeIndex, dist, rect, gw, gh, fallbackBox);
  }
  lefts.sort((a, b) => a - b);
  rights.sort((a, b) => a - b);
  const safeLx0 = lefts[Math.min(lefts.length - 1, Math.floor(lefts.length * 0.78))];
  const safeLx1 = rights[Math.max(0, Math.floor(rights.length * 0.22))];
  if (safeLx1 <= safeLx0 + 6) {
    return clampFallbackInsideLobe(owner, lobeIndex, dist, rect, gw, gh, fallbackBox);
  }

  const ymin = Math.max(0, Math.min(1000, Math.round(((rect.y0 + safeLy0) / gh) * 1000)));
  const ymax = Math.max(ymin + 12, Math.min(1000, Math.round(((rect.y0 + safeLy1) / gh) * 1000)));
  const xmin = Math.max(0, Math.min(1000, Math.round(((rect.x0 + safeLx0) / gw) * 1000)));
  const xmax = Math.max(xmin + 12, Math.min(1000, Math.round(((rect.x0 + safeLx1) / gw) * 1000)));
  return [ymin, xmin, ymax, xmax];
}
