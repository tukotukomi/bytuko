// Maths only: homographies, outlines and distance fields. No DOM, so it runs in Node too.
// "Scene units": x runs 0..aspect and y runs 0..1 over the photo.
// "Stage units": x and y run 0..1 over the phone screen, which is what the projector shows.

export const IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1]; // row-major 3x3

export function mul(a, b) {
  const o = new Array(9).fill(0);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
    for (let k = 0; k < 3; k++) o[r * 3 + c] += a[r * 3 + k] * b[k * 3 + c];
  return o;
}
export function apply(m, [x, y]) {
  const w = m[6] * x + m[7] * y + m[8];
  return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
}
export function invert(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-14) return null;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / det);
}

// Least-squares homography through 4 or more point pairs.
export function homography(src, dst) {
  const N = Array.from({ length: 8 }, () => new Array(9).fill(0));
  const add = (row, v) => {
    for (let i = 0; i < 8; i++) { for (let j = 0; j < 8; j++) N[i][j] += row[i] * row[j]; N[i][8] += row[i] * v; }
  };
  src.forEach(([x, y], i) => {
    const [u, v] = dst[i];
    add([x, y, 1, 0, 0, 0, -u * x, -u * y], u);
    add([0, 0, 0, x, y, 1, -v * x, -v * y], v);
  });
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(N[r][c]) > Math.abs(N[p][c])) p = r;
    if (Math.abs(N[p][c]) < 1e-12) return null;
    [N[c], N[p]] = [N[p], N[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = N[r][c] / N[c][c];
      for (let k = c; k < 9; k++) N[r][k] -= f * N[c][k];
    }
  }
  return [...N.map((r, i) => r[8] / r[i]), 1];
}

// Best homography when some pairs are wrong, e.g. a dot that landed on an object in front of the wall.
export function robustHomography(src, dst, tol) {
  const n = src.length;
  if (n < 4) return null;
  let best = null, roll = 7;
  const next = () => (roll = roll * 16807 % 2147483647) % n; // repeatable random picks
  for (let t = 0; t < 1500; t++) {
    const ids = [next(), next(), next(), next()];
    if (new Set(ids).size < 4) continue;
    const m = homography(ids.map(i => src[i]), ids.map(i => dst[i]));
    if (!m) continue;
    const good = [];
    let err = 0;
    for (let i = 0; i < n; i++) {
      const q = apply(m, src[i]), e = Math.hypot(q[0] - dst[i][0], q[1] - dst[i][1]);
      if (e < tol) { good.push(i); err += e; }
    }
    if (!best || good.length > best.good.length || (good.length === best.good.length && err < best.err)) best = { good, err };
  }
  if (!best || best.good.length < 4) return null;
  const m = homography(best.good.map(i => src[i]), best.good.map(i => dst[i]));
  return m && { m, inliers: best.good.length };
}

export const area = p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2;
export function bounds(p) {
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
export function inside(p, x, y) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i], [c, d] = p[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) hit = !hit;
  }
  return hit;
}
export function iou(p, q, n = 64) {
  const a = bounds(p), b = bounds(q);
  const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), x1 = Math.max(a[2], b[2]), y1 = Math.max(a[3], b[3]);
  if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) return 0;
  let both = 0, any = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + .5) / n * (x1 - x0), y = y0 + (j + .5) / n * (y1 - y0);
    const s = inside(p, x, y), t = inside(q, x, y);
    if (s && t) both++;
    if (s || t) any++;
  }
  return any ? both / any : 0;
}

// Largest outline of field > 0 (marching squares, edge positions interpolated). Points in cell units.
export function contour(field, w, h) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -4 : field[y * w + x]);
  const key = (x, y, v) => ((y + 1) * (w + 2) + x + 1) * 2 + v; // v: 0 = edge to the right, 1 = edge down
  const next = new Map(), pos = new Map();
  const cut = (a, b) => a / (a - b);
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1);
    const k = (a > 0) | (b > 0) << 1 | (c > 0) << 2 | (d > 0) << 3;
    if (!k || k === 15) continue;
    const T = key(x, y, 0), B = key(x, y + 1, 0), L = key(x, y, 1), R = key(x + 1, y, 1);
    pos.set(T, [x + cut(a, b), y]); pos.set(B, [x + cut(d, c), y + 1]);
    pos.set(L, [x, y + cut(a, d)]); pos.set(R, [x + 1, y + cut(b, c)]);
    const seg = { 1: [L, T], 2: [T, R], 3: [L, R], 4: [R, B], 5: [L, T, R, B], 6: [T, B], 7: [L, B], 8: [B, L], 9: [B, T], 10: [T, R, B, L], 11: [B, R], 12: [R, L], 13: [R, T], 14: [T, L] }[k];
    for (let i = 0; i < seg.length; i += 2) next.set(seg[i], seg[i + 1]);
  }
  let best = [], bestArea = 0;
  while (next.size) {
    const loop = [];
    let k = next.keys().next().value;
    while (next.has(k)) { loop.push(pos.get(k)); const n = next.get(k); next.delete(k); k = n; }
    const s = Math.abs(area(loop));
    if (s > bestArea) { best = loop; bestArea = s; }
  }
  return best;
}

export function simplify(p, eps) {
  if (p.length < 4) return p;
  let far = 0, fd = 0;
  p.forEach((q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > fd) { fd = d; far = i; } });
  const rdp = s => {
    const a = s[0], b = s[s.length - 1];
    let m = 0, mi = 0;
    for (let i = 1; i < s.length - 1; i++) { const d = segDist(s[i][0], s[i][1], a, b); if (d > m) { m = d; mi = i; } }
    return m <= eps ? [a] : [...rdp(s.slice(0, mi + 1)), ...rdp(s.slice(mi))];
  };
  return [...rdp(p.slice(0, far + 1)), ...rdp([...p.slice(far), p[0]])];
}
function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

// Clean up a traced outline: a nearly straight-sided thing becomes four corners, a nearly round one an ellipse.
export function tidy(raw) {
  const size = Math.sqrt(Math.abs(area(raw)));
  const line = simplify(raw, size * .012);
  for (let e = .03; e < .22; e += .015) {
    const q = simplify(raw, size * e);
    if (q.length < 4) break;
    if (q.length === 4) { if (iou(q, line) > .93) return { poly: q, kind: 'quad' }; break; }
  }
  const [x0, y0, x1, y1] = bounds(line), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const el = Array.from({ length: 40 }, (_, i) => [cx + Math.cos(i / 40 * 2 * Math.PI) * (x1 - x0) / 2, cy + Math.sin(i / 40 * 2 * Math.PI) * (y1 - y0) / 2]);
  if (iou(el, line) > .955) return { poly: el, kind: 'round' };
  return { poly: line, kind: 'free' };
}

// Distance field of one or more outlines on an n x n grid over box. Four floats a cell:
// depth (positive inside), then cos and sin of the position along the nearest outline.
export function field(polys, box, n) {
  const out = new Float32Array(n * n * 4);
  const segs = [];
  for (const p of polys) {
    const len = p.map((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); });
    const sum = len.reduce((a, b) => a + b, 0) || 1;
    let run = 0;
    p.forEach((a, i) => { segs.push([a, p[(i + 1) % p.length], run / sum, len[i] / sum]); run += len[i]; });
  }
  let max = 1e-4;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = box[0] + (i + .5) / n * (box[2] - box[0]), y = box[1] + (j + .5) / n * (box[3] - box[1]);
    let d = 1e9, s = 0;
    for (const [a, b, s0, sl] of segs) {
      const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
      const e = (x - a[0] - t * dx) ** 2 + (y - a[1] - t * dy) ** 2;
      if (e < d) { d = e; s = s0 + t * sl; }
    }
    d = Math.sqrt(d);
    if (!polys.some(p => inside(p, x, y))) d = -d;
    max = Math.max(max, d);
    const o = (j * n + i) * 4;
    out[o] = d; out[o + 1] = Math.cos(s * 2 * Math.PI); out[o + 2] = Math.sin(s * 2 * Math.PI);
  }
  return { data: out, max };
}

/* ---------- the scan ----------
   All dots light at once, then blink: in frame b, a dot is lit if bit b of its number is 1, and the next frame shows the
   opposite. Comparing the two names every dot, whatever it landed on. */
export const BITS = 6;
export function dotGrid(upright) {
  const nx = upright ? 6 : 9, ny = upright ? 9 : 6, at = (i, n, m) => m + (1 - 2 * m) * i / (n - 1);
  return Array.from({ length: nx * ny }, (_, i) => [at(i % nx, nx, .06), at(i / nx | 0, ny, .09)]);
}
export const litIn = (dots, bit, flip) => dots.filter((_, i) => !!((i + 1) >> bit & 1) !== flip);

// dark, all, full: grey frames with nothing, every dot, and everything lit. bits: BITS pairs of [lit, opposite].
// Returns { at: 0..1 in the frame, r: size in frame heights, to: where it was on the projector }.
export function readDots({ dark, all, full, bits }, w, h, dots) {
  const gain = new Float32Array(w * h), seen = new Uint8Array(w * h), list = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const k = y * w + x;
    let s = 0;
    for (let j = -w; j <= w; j += w) for (let i = -1; i < 2; i++) s += all[k + j + i] - dark[k + j + i];
    // Dividing by the lit view stops pale surfaces from pulling a dot's centre their way.
    if ((s /= 9) > 9) { gain[k] = s / (Math.max(0, full[k] - dark[k]) + 12); list.push(gain[k]); }
  }
  if (list.length < 20) return [];
  const cut = list.sort((a, b) => a - b)[list.length * .9 | 0] * .45;
  const blobs = [];
  for (let k0 = 0; k0 < w * h; k0++) {
    if (seen[k0] || gain[k0] < cut) continue;
    const stack = [k0], cells = []; seen[k0] = 1;
    let sx = 0, sy = 0, sw = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    while (stack.length) {
      const k = stack.pop(), x = k % w, y = k / w | 0, v = Math.min(gain[k], cut * 2);
      cells.push(k); sx += x * v; sy += y * v; sw += v;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const q of [k - 1, k + 1, k - w, k + w]) if (!seen[q] && gain[q] >= cut) { seen[q] = 1; stack.push(q); }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (cells.length >= 9 && Math.max(bw, bh) < 2.6 * Math.min(bw, bh) && cells.length > bw * bh * .5) blobs.push({ cells, x: sx / sw, y: sy / sw });
  }
  if (!blobs.length) return [];
  const mid = blobs.map(b => b.cells.length).sort((a, b) => a - b)[blobs.length >> 1], named = new Map();
  for (const b of blobs) {
    const n = b.cells.length;
    if (n < mid * .35 || n > mid * 3) continue; // a dot split by an edge, or two run together
    let id = 0, sure = true;
    const mean = (p, q) => b.cells.reduce((s, k) => s + p[k] - q[k], 0) / n, height = mean(all, dark);
    bits.forEach(([p, q], i) => { const d = mean(p, q); if (Math.abs(d) < height * .3) sure = false; if (d > 0) id |= 1 << i; });
    if (!sure || id < 1 || id > dots.length) continue;
    named.set(id, named.has(id) ? null : { at: [(b.x + .5) / w, (b.y + .5) / h], r: Math.sqrt(n / Math.PI) / h, to: dots[id - 1] });
  }
  return [...named.values()].filter(Boolean);
}

// How the dots on one object differ from the flat wall: a small correction on the projector, or null if there is none.
// dots: { at: scene units, r, to }
export function settle(poly, dots, H) {
  const on = dots.filter(({ at: [x, y], r }) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([i, j]) => inside(poly, x + i, y + j)))
    .map(d => { const from = apply(H, d.at); return { from, to: d.to, off: [d.to[0] - from[0], d.to[1] - from[1]] }; }).filter(d => Math.hypot(...d.off) < .2);
  if (!on.length) return null;
  const mid = i => on.map(d => d.off[i]).sort((a, b) => a - b)[on.length >> 1], m = [mid(0), mid(1)];
  const good = on.filter(d => Math.hypot(d.off[0] - m[0], d.off[1] - m[1]) < .03);
  if (!good.length) return null;
  const avg = g => good.reduce((s, d) => s + g(d), 0) / good.length;
  const cx = avg(d => d.from[0]), cy = avg(d => d.from[1]), ox = avg(d => d.off[0]), oy = avg(d => d.off[1]);
  if (Math.hypot(ox, oy) < .003 && good.every(d => Math.hypot(...d.off) < .006)) return null;
  const X = d => d.from[0] - cx, Y = d => d.from[1] - cy, xx = avg(d => X(d) ** 2), yy = avg(d => Y(d) ** 2), xy = avg(d => X(d) * Y(d)), det = xx * yy - xy * xy;
  if (good.length < 4 || Math.min(xx, yy) < .0015 || det < .2 * xx * yy) return [1, 0, ox, 0, 1, oy, 0, 0, 1];
  const fit = i => { const a = avg(d => X(d) * d.off[i]), b = avg(d => Y(d) * d.off[i]); return [(a * yy - b * xy) / det, (b * xx - a * xy) / det]; };
  const [a, b] = fit(0), [c, d] = fit(1);
  return [1 + a, b, ox - a * cx - b * cy, c, 1 + d, oy - c * cx - d * cy, 0, 0, 1];
}
