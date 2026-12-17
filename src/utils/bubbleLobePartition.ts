export type Box2D = [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0..1000

export interface LobeSeed {
  id: string;
  box_2d: Box2D;
}

export interface BoundingRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ClampEdgeFlags {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
}

const ALL_EDGES_CLAMPED: ClampEdgeFlags = { top: true, bottom: true, left: true, right: true };

export { computeSafeLobeBox } from './bubbleSafeBox.ts';

export function computeRoiWallDistance(
  enclosedRoiMask: Uint8Array,
  rw: number,
  rh: number,
  clampEdges: ClampEdgeFlags = ALL_EDGES_CLAMPED
): Float32Array {
  const size = rw * rh;
  const raw = new Int32Array(size);
  for (let i = 0; i < size; i += 1) raw[i] = enclosedRoiMask[i] ? 1_000_000 : 0;

  for (let y = 0; y < rh; y += 1) {
    const row = y * rw;
    for (let x = 0; x < rw; x += 1) {
      const idx = row + x;
      let b = raw[idx];
      if (b === 0) continue;
      if (x === 0 && clampEdges.left) b = Math.min(b, 3);
      if (y === 0 && clampEdges.top) b = Math.min(b, 3);
      if (x > 0 && raw[idx - 1] + 3 < b) b = raw[idx - 1] + 3;
      if (y > 0) {
        if (raw[idx - rw] + 3 < b) b = raw[idx - rw] + 3;
        if (x > 0 && raw[idx - rw - 1] + 4 < b) b = raw[idx - rw - 1] + 4;
        if (x + 1 < rw && raw[idx - rw + 1] + 4 < b) b = raw[idx - rw + 1] + 4;
      }
      raw[idx] = b;
    }
  }

  for (let y = rh - 1; y >= 0; y -= 1) {
    const row = y * rw;
    for (let x = rw - 1; x >= 0; x -= 1) {
      const idx = row + x;
      let b = raw[idx];
      if (b === 0) continue;
      if (x === rw - 1 && clampEdges.right) b = Math.min(b, 3);
      if (y === rh - 1 && clampEdges.bottom) b = Math.min(b, 3);
      if (x + 1 < rw && raw[idx + 1] + 3 < b) b = raw[idx + 1] + 3;
      if (y + 1 < rh) {
        if (raw[idx + rw] + 3 < b) b = raw[idx + rw] + 3;
        if (x + 1 < rw && raw[idx + rw + 1] + 4 < b) b = raw[idx + rw + 1] + 4;
        if (x > 0 && raw[idx + rw - 1] + 4 < b) b = raw[idx + rw - 1] + 4;
      }
      raw[idx] = b;
    }
  }

  const dist = new Float32Array(size);
  for (let i = 0; i < size; i += 1) dist[i] = raw[i] / 3;
  return dist;
}

function snapSeedCenterToSpine(
  lx0: number,
  ly0: number,
  rw: number,
  rh: number,
  enclosedRoiMask: Uint8Array,
  dist: Float32Array,
  allRawCenters: Array<{ x: number; y: number }>,
  selfIdx: number
): { x: number; y: number } {
  let cx = Math.max(0, Math.min(rw - 1, lx0));
  let cy = Math.max(0, Math.min(rh - 1, ly0));

  if (!enclosedRoiMask[cy * rw + cx]) {
    let bestD2 = Infinity;
    for (let y = 0; y < rh; y += 2) {
      for (let x = 0; x < rw; x += 2) {
        if (!enclosedRoiMask[y * rw + x]) continue;
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d2 < bestD2) {
          bestD2 = d2;
          cx = x;
          cy = y;
        }
      }
    }
  }

  const colThresh = Math.max(16, rw * 0.14);
  if (allRawCenters.some((o, idx) => idx !== selfIdx && Math.abs(o.x - cx) < colThresh)) {
    return { x: cx, y: cy };
  }

  const maxClimb = Math.round(rh * 0.28);
  let bestX = cx;
  let bestY = cy;
  let bestDist = dist[cy * rw + cx];

  for (const dir of [-1, 1]) {
    let curX = cx;
    let curY = cy;
    while (curY + dir >= 0 && curY + dir < rh && Math.abs(curY + dir - cy) <= maxClimb) {
      const ny = curY + dir;
      let rowBestX = curX;
      let rowBestD = -1;
      for (let dx = -2; dx <= 2; dx += 1) {
        const nx = curX + dx;
        if (Math.abs(nx - cx) > 6 || nx < 0 || nx >= rw || !enclosedRoiMask[ny * rw + nx]) continue;
        const d = dist[ny * rw + nx];
        if (d > rowBestD) {
          rowBestD = d;
          rowBestX = nx;
        }
      }
      if (rowBestD < 2 || rowBestD < bestDist * 0.75) break;
      curX = rowBestX;
      curY = ny;
      if (rowBestD > bestDist) {
        bestDist = rowBestD;
        bestX = curX;
        bestY = curY;
      }
    }
  }
  return { x: bestX, y: bestY };
}

export function partitionEnclosedLobes(
  enclosedRoiMask: Uint8Array,
  dist: Float32Array,
  rect: BoundingRect,
  gw: number,
  gh: number,
  seeds: LobeSeed[]
): Int16Array {
  const rw = rect.x1 - rect.x0 + 1;
  const rh = rect.y1 - rect.y0 + 1;
  const size = rw * rh;
  const owner = new Int16Array(size).fill(-1);
  if (seeds.length === 0) return owner;
  if (seeds.length === 1) {
    for (let i = 0; i < size; i += 1) if (enclosedRoiMask[i]) owner[i] = 0;
    return owner;
  }

  const rawCenters = seeds.map((s) => ({
    x: Math.round(((s.box_2d[1] + s.box_2d[3]) / 2000) * gw) - rect.x0,
    y: Math.round(((s.box_2d[0] + s.box_2d[2]) / 2000) * gh) - rect.y0,
  }));

  const BUCKETS = 64;
  const buckets: number[][] = Array.from({ length: BUCKETS }, () => []);
  const bestCost = new Int32Array(size).fill(1_000_000_000);
  let remaining = 0;

  for (let k = 0; k < seeds.length; k += 1) {
    const snapped = snapSeedCenterToSpine(
      rawCenters[k].x, rawCenters[k].y, rw, rh, enclosedRoiMask, dist, rawCenters, k
    );
    for (let dy = -3; dy <= 3; dy += 1) {
      const y = snapped.y + dy;
      if (y < 0 || y >= rh) continue;
      for (let dx = -3; dx <= 3; dx += 1) {
        const x = snapped.x + dx;
        if (x < 0 || x >= rw) continue;
        const idx = y * rw + x;
        if (enclosedRoiMask[idx] && bestCost[idx] > 0) {
          bestCost[idx] = 0;
          owner[idx] = k;
          buckets[0].push(idx);
          remaining += 1;
        }
      }
    }
  }

  let currentCost = 0;
  const offsets = [-1, 1, -rw, rw];
  while (remaining > 0) {
    const bucket = buckets[currentCost & (BUCKETS - 1)];
    if (bucket.length === 0) {
      currentCost += 1;
      continue;
    }
    const idx = bucket.pop()!;
    remaining -= 1;
    if (bestCost[idx] < currentCost) continue;
    const k = owner[idx];
    const x = idx % rw;
    const y = (idx - x) / rw;

    for (let d = 0; d < 4; d += 1) {
      if ((d === 0 && x === 0) || (d === 1 && x === rw - 1)) continue;
      if ((d === 2 && y === 0) || (d === 3 && y === rh - 1)) continue;
      const nIdx = idx + offsets[d];
      if (!enclosedRoiMask[nIdx]) continue;
      const denom = dist[nIdx] * 0.36 + 1;
      const nextCost = currentCost + (d < 2 ? 4 : 3) + Math.min(28, Math.round(28 / (denom * denom)));
      if (nextCost < bestCost[nIdx]) {
        bestCost[nIdx] = nextCost;
        owner[nIdx] = k;
        buckets[nextCost & (BUCKETS - 1)].push(nIdx);
        remaining += 1;
      }
    }
  }
  return owner;
}
