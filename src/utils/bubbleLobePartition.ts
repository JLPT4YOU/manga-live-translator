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

export function computeRoiWallDistance(
  enclosedRoiMask: Uint8Array,
  rw: number,
  rh: number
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

/**
 * Climbs each seed vertically along its lobe spine toward a higher `dist` center
 * (when no sibling seed shares that vertical column), preventing top/bottom drifted boxes
 * from losing territory across pinched necks.
 */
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

  // Only climb vertically along column if no sibling seed shares this X column
  const colThresh = Math.max(16, rw * 0.14);
  const sharesColumn = allRawCenters.some(
    (other, idx) => idx !== selfIdx && Math.abs(other.x - cx) < colThresh
  );
  if (sharesColumn) return { x: cx, y: cy };

  let bestX = cx;
  let bestY = cy;
  let bestDist = dist[cy * rw + cx];

  for (const dir of [-1, 1]) {
    let curX = cx;
    let curY = cy;
    while (curY + dir >= 0 && curY + dir < rh) {
      const ny = curY + dir;
      let rowBestX = curX;
      let rowBestD = -1;
      for (let dx = -2; dx <= 2; dx += 1) {
        const nx = curX + dx;
        // keep the climb on this seed's own spine (never drift into a sibling lobe)
        if (Math.abs(nx - cx) > 6) continue;
        if (nx >= 0 && nx < rw && enclosedRoiMask[ny * rw + nx]) {
          const d = dist[ny * rw + nx];
          if (d > rowBestD) {
            rowBestD = d;
            rowBestX = nx;
          }
        }
      }
      // Stop at pinched necks so a seed never climbs into a sibling lobe
      if (rowBestD < 2 || rowBestD < bestDist * 0.7) break;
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
      rawCenters[k].x,
      rawCenters[k].y,
      rw,
      rh,
      enclosedRoiMask,
      dist,
      rawCenters,
      k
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
      const neckPenalty = Math.min(28, Math.round(28 / (denom * denom)));
      const nextCost = currentCost + (d < 2 ? 4 : 3) + neckPenalty;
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
  if (lobeArea < 64 || maxD < 4) return fallbackBox;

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

  if (bestCx < 0) return fallbackBox;
  const minSafeWall = Math.max(2.2, maxD * (isNarration ? 0.12 : 0.2));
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
  if (coreY1 <= coreY0 + 4) return fallbackBox;

  const vInset = (coreY1 - coreY0) * (isNarration ? 0.05 : 0.11);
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
  if (lefts.length === 0) return fallbackBox;
  lefts.sort((a, b) => a - b);
  rights.sort((a, b) => a - b);
  const safeLx0 = lefts[Math.min(lefts.length - 1, Math.floor(lefts.length * 0.78))];
  const safeLx1 = rights[Math.max(0, Math.floor(rights.length * 0.22))];
  if (safeLx1 <= safeLx0 + 6) return fallbackBox;

  const ymin = Math.max(0, Math.min(1000, Math.round(((rect.y0 + safeLy0) / gh) * 1000)));
  const ymax = Math.max(ymin + 12, Math.min(1000, Math.round(((rect.y0 + safeLy1) / gh) * 1000)));
  const xmin = Math.max(0, Math.min(1000, Math.round(((rect.x0 + safeLx0) / gw) * 1000)));
  const xmax = Math.max(xmin + 12, Math.min(1000, Math.round(((rect.x0 + safeLx1) / gw) * 1000)));
  return [ymin, xmin, ymax, xmax];
}
