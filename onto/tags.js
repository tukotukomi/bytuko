// The scan's markers. Each is a 6 x 6 cell square with a solid rim and 16 cells inside that spell its number, so a single
// photo is enough to know which marker it is and where its four corners landed. Maths only: runs in Node too.
import { mul, homography, robustHomography, apply, invert } from './geom.js?v=4';

const PITCH = 7; // cells from one marker to the next: 6 and a gap
// Extended BCH(16,7): any two numbers differ in at least 6 of 16 cells, so one misread cell is put right.
const CODES = (() => {
  const list = [];
  for (let n = 1; n < 127; n++) {
    let c = n << 8;
    for (let b = 14; b >= 8; b--) if (c >> b & 1) c ^= 0b111010001 << (b - 8);
    c |= n << 8;
    let p = 0; for (let b = 0; b < 15; b++) p ^= c >> b & 1;
    const code = c << 1 | p; if (code && code !== 0xffff) list.push(code);
  }
  return list;
})();
const ONES = new Uint8Array(65536); for (let i = 1; i < 65536; i++) ONES[i] = ONES[i >> 1] + (i & 1);
const LOOKUP = new Int16Array(65536).fill(-1);
CODES.forEach((c, i) => { LOOKUP[c] = i; for (let b = 0; b < 16; b++) LOOKUP[c ^ 1 << b] = i; });

// Where the markers go on a projector picture of this shape. corners: 0..1, clockwise from the top left.
// The fine sheet has more markers than there are numbers, so numbers repeat; the first sheet tells us which is which.
export function sheet(aspect, fine = false) {
  const [long, short] = fine ? [26, 14] : [14, 8], nx = aspect > 1 ? long : short, ny = aspect > 1 ? short : long;
  const cell = Math.min(aspect / (nx * PITCH + 1), 1 / (ny * PITCH + 1)), gx = (aspect - nx * 6 * cell) / (nx + 1), gy = (1 - ny * 6 * cell) / (ny + 1);
  return Array.from({ length: nx * ny }, (_, i) => {
    const x = gx + (i % nx) * (6 * cell + gx), y = gy + (i / nx | 0) * (6 * cell + gy), s = 6 * cell;
    const at = (a, b) => [(x + a * s) / aspect, y + b * s];
    return { id: i, code: i % CODES.length, x, y, cell, aspect, corners: [at(0, 0), at(1, 0), at(1, 1), at(0, 1)] };
  });
}
export const dark = (id, c, r) => c === 0 || r === 0 || c === 5 || r === 5 || !!(CODES[id] >> ((r - 1) * 4 + c - 1) & 1);

const pick = (g, w, h, x, y) => {
  x = Math.max(0, Math.min(w - 1.001, x - .5)); y = Math.max(0, Math.min(h - 1.001, y - .5));
  const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * w + i;
  return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + w] * (1 - a) + g[k + w + 1] * a) * b;
};
const UNIT = [[0, 0], [6, 0], [6, 6], [0, 6]];

// Pull each side onto the strongest edge near it, then cross neighbouring sides for exact corners.
function sharpen(g, w, h, quad) {
  const lines = [];
  for (let s = 0; s < 4; s++) {
    const a = quad[s], b = quad[(s + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), nx = dy / len, ny = -dx / len; // outwards
    const reach = Math.max(1.5, len / 12), pts = [];
    for (let t = .1; t < .91; t += .08) {
      const x = a[0] + dx * t, y = a[1] + dy * t; let top = 0, sum = 0, at = 0;
      const step = reach / 5, d = [];
      for (let o = -6; o <= 6; o++) d.push(pick(g, w, h, x + nx * o * step, y + ny * o * step));
      for (let o = 1; o < 12; o++) top = Math.max(top, d[o + 1] - d[o - 1]);
      for (let o = 1; o < 12; o++) { const v = d[o + 1] - d[o - 1] - top * .5; if (v > 0) { sum += v; at += v * (o - 6) * step; } }
      if (sum) pts.push([x + nx * at / sum, y + ny * at / sum]);
    }
    if (pts.length < 6) return null;
    const fit = q => {
      const mx = q.reduce((m, p) => m + p[0], 0) / q.length, my = q.reduce((m, p) => m + p[1], 0) / q.length;
      let xx = 0, yy = 0, xy = 0; for (const [x, y] of q) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
      const th = .5 * Math.atan2(2 * xy, xx - yy); return [mx, my, Math.cos(th), Math.sin(th)];
    };
    const far = ([mx, my, c, d]) => p => Math.abs((p[0] - mx) * d - (p[1] - my) * c);
    const l = fit(pts), f = far(l), keep = [...pts].sort((p, q) => f(p) - f(q)).slice(0, Math.ceil(pts.length * .75));
    lines.push(fit(keep));
  }
  return lines.map((l, i) => {
    const m = lines[(i + 3) % 4], det = l[2] * m[3] - l[3] * m[2]; if (Math.abs(det) < .2) return null;
    const t = ((m[0] - l[0]) * m[3] - (m[1] - l[1]) * m[2]) / det; return [l[0] + l[2] * t, l[1] + l[3] * t];
  });
}
// want: the number we expect here, if we know it; then a few misread cells are fine.
function read(g, w, h, quad, want = -1) {
  const H = homography(UNIT, quad); if (!H) return null;
  const at = (x, y) => pick(g, w, h, ...apply(H, [x, y]));
  let rim = 0, gap = 0;
  for (let i = 0; i < 6; i++) { rim += at(i + .5, .5) + at(i + .5, 5.5) + at(.5, i + .5) + at(5.5, i + .5); gap += at(i + .5, -.5) + at(i + .5, 6.5) + at(-.5, i + .5) + at(6.5, i + .5); }
  rim /= 24; gap /= 24;
  if (gap - rim < 2) return null;
  const mid = (rim + gap) / 2; let bad = 0, code = 0;
  for (let i = 0; i < 6; i++) bad += (at(i + .5, .5) > mid) + (at(i + .5, 5.5) > mid) + (at(.5, i + .5) > mid) + (at(5.5, i + .5) > mid);
  if (bad > (want < 0 ? 3 : 6)) return null;
  for (let r = 1; r < 5; r++) for (let c = 1; c < 5; c++) {
    const v = (at(c + .5, r + .5) * 2 + at(c + .3, r + .3) + at(c + .7, r + .3) + at(c + .3, r + .7) + at(c + .7, r + .7)) / 6;
    if (v < mid) code |= 1 << ((r - 1) * 4 + c - 1);
  }
  if (want >= 0) return ONES[code ^ CODES[want]] <= 3 ? { id: want, clean: gap - rim } : null;
  const id = LOOKUP[code];
  return id < 0 ? null : { id, clean: gap - rim };
}

// Finds dark markers on a light ground. Returns [{ id: number read, clean, corners: pixels, clockwise from the top left }].
function scan(src, w, h, count) {
  const g = new Float32Array(w * h), sum = new Float64Array((w + 1) * (h + 1)), found = [];
  for (let y = 0; y < h; y++) { let run = 0; for (let x = 0; x < w; x++) { run += src[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + run; } }
  const mean = (x, y, r) => { const a = Math.max(0, x - r), b = Math.max(0, y - r), c = Math.min(w, x + r + 1), d = Math.min(h, y + r + 1), W = w + 1; return (sum[d * W + c] - sum[b * W + c] - sum[d * W + a] + sum[b * W + a]) / ((c - a) * (d - b)); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = mean(x, y, 1);
  const stack = new Int32Array(w * h);
  for (const r of [w / 110 | 0, w / 45 | 0]) { // small windows follow patchy surfaces, large ones suit big markers
    const on = new Uint8Array(w * h);
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const m = mean(x, y, r); if (g[y * w + x] < m - 1 - m * .012) on[y * w + x] = 1; }
    for (let k0 = 0; k0 < w * h; k0++) {
      if (on[k0] !== 1) continue;
      let top = 0, n = 0; stack[top++] = k0; on[k0] = 2;
      let tl = [1e9], tr = [-1e9], br = [-1e9], bl = [1e9];
      while (top) {
        const k = stack[--top], x = k % w, y = k / w | 0; n++;
        if (x + y < tl[0]) tl = [x + y, x, y]; if (x - y > tr[0]) tr = [x - y, x + 1, y]; if (x + y > br[0]) br = [x + y, x + 1, y + 1]; if (x - y < bl[0]) bl = [x - y, x, y + 1];
        if (on[k - 1] === 1) { on[k - 1] = 2; stack[top++] = k - 1; } if (on[k + 1] === 1) { on[k + 1] = 2; stack[top++] = k + 1; }
        if (on[k - w] === 1) { on[k - w] = 2; stack[top++] = k - w; } if (on[k + w] === 1) { on[k + w] = 2; stack[top++] = k + w; }
      }
      const q = [tl, tr, br, bl].map(p => [p[1], p[2]]), side = q.map((p, i) => Math.hypot(p[0] - q[(i + 1) % 4][0], p[1] - q[(i + 1) % 4][1])), lo = Math.min(...side), hi = Math.max(...side);
      if (lo < 14 || hi > w / 4 || hi > lo * 2.2 || n < lo * lo * .25) continue;
      const fine = sharpen(g, w, h, q); if (!fine || fine.some(p => !p) || fine.some((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) > hi * .2)) continue;
      const t = read(g, w, h, fine); if (!t || t.id >= count) continue;
      const was = found.find(f => f.id === t.id && Math.hypot(f.corners[0][0] - fine[0][0], f.corners[0][1] - fine[0][1]) < lo / 2);
      if (!was) found.push({ id: t.id, clean: t.clean, corners: fine }); else if (t.clean > was.clean) { was.clean = t.clean; was.corners = fine; }
    }
  }
  return found;
}
export function findTags(src, w, h, count) {
  const best = new Map(); for (const t of scan(src, w, h, count)) if (!(best.get(t.id)?.clean > t.clean)) best.set(t.id, t);
  return new Map([...best].map(([id, t]) => [id, t.corners]));
}
// For the fine sheet: settles which of the same-numbered markers each one is, given roughly where all of them should be.
// The phone may have moved since, so first find the one shift that most of them agree on.
function findRepeats(src, w, h, marks, guess) {
  const list = scan(src, w, h, CODES.length), by = new Map(), votes = new Map(), bin = 14, out = new Map();
  for (const m of marks) { if (!by.has(m.code)) by.set(m.code, []); by.get(m.code).push([m.id, guess[m.id]]); }
  const offs = list.flatMap(t => (by.get(t.id) || []).map(([id, q]) => ({ t, id, dx: t.corners[0][0] - q[0][0], dy: t.corners[0][1] - q[0][1] }))).filter(o => Math.hypot(o.dx, o.dy) < h * .2);
  for (const o of offs) for (const i of [0, 1]) for (const j of [0, 1]) { const k = `${Math.floor(o.dx / bin) + i},${Math.floor(o.dy / bin) + j}`; votes.set(k, (votes.get(k) || 0) + 1); }
  const top = [...votes].sort((p, q) => q[1] - p[1])[0]; if (!top || top[1] < 8) return out;
  const [cx, cy] = top[0].split(',').map(v => v * bin), size = Math.abs(guess[0][1][0] - guess[0][0][0]);
  for (const o of offs.sort((p, q) => Math.hypot(q.dx - cx, q.dy - cy) - Math.hypot(p.dx - cx, p.dy - cy))) if (Math.hypot(o.dx - cx, o.dy - cy) < Math.max(bin, size * 1.5)) out.set(o.id, o.t.corners);
  return out;
}
export const flip = g => g.map(v => 255 - v);


// How far the phone moved between two photos, in pixels, from their broad light and shade (the markers blur away).
function drift(a, b, w, h) {
  const k = 8, W = w / k | 0, H = h / k | 0;
  const soft = g => {
    let s = new Float32Array(W * H), t = new Float32Array(W * H);
    for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) s[(y / k | 0) * W + (x / k | 0)] += g[y * w + x] / k / k;
    for (let n = 0; n < 3; n++) { // three box blurs, 7 wide
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let i = -3; i < 4; i++) v += s[y * W + Math.max(0, Math.min(W - 1, x + i))]; t[y * W + x] = v / 7; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let i = -3; i < 4; i++) v += t[Math.max(0, Math.min(H - 1, y + i)) * W + x]; s[y * W + x] = v / 7; }
    }
    const e = new Float32Array(W * H * 2); // slopes of the log, so overall brightness drops out
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const q = y * W + x; e[q * 2] = Math.log((s[q + 1] + 4) / (s[q - 1] + 4)); e[q * 2 + 1] = Math.log((s[q + W] + 4) / (s[q - W] + 4)); }
    return e;
  };
  const p = soft(a), q = soft(b), R = Math.ceil(H * .11);
  const cost = (dx, dy) => { let s = 0, n = 0; for (let y = Math.max(0, -dy) + 1; y < H - 1 - Math.max(0, dy); y += 2) for (let x = Math.max(0, -dx) + 1; x < W - 1 - Math.max(0, dx); x += 2) { const i = (y * W + x) * 2, j = ((y + dy) * W + x + dx) * 2; s += (p[i] - q[j]) ** 2 + (p[i + 1] - q[j + 1]) ** 2; n++; } return s / n; };
  let best = [Infinity, 0, 0];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const c = cost(dx, dy); if (c < best[0]) best = [c, dx, dy]; }
  const [c, dx, dy] = best, part = (l, r) => (l + r - 2 * c > 0 ? Math.max(-.5, Math.min(.5, (l - r) / (l + r - 2 * c) / 2)) : 0);
  return [(dx + part(cost(dx - 1, dy), cost(dx + 1, dy))) * k, (dy + part(cost(dx, dy - 1), cost(dx, dy + 1))) * k];
}
// The difference of the two photos cancels the room's light and the surfaces' own patterns. b is moved to where the phone was for a.
function contrast(a, b, M, w, h) {
  const out = new Float32Array(w * h).fill(128);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x + .5, Y = y + .5, z = M[6] * X + M[7] * Y + M[8], u = (M[0] * X + M[1] * Y + M[2]) / z, v = (M[3] * X + M[4] * Y + M[5]) / z;
    if (u < 1 || v < 1 || u > w - 2 || v > h - 2) continue;
    const p = a[y * w + x], q = pick(b, w, h, u, v); out[y * w + x] = 128 + 120 * Math.max(-1, Math.min(1, 2 * (p - q) / (p + q + 8)));
  }
  return out;
}
const pairs = (map, marks) => [[...map.values()].flat(), [...map.keys()].flatMap(id => marks[id].corners)];
const centre = q => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];

// Throws out markers that neither sit on the main surface nor agree with a neighbour, then looks for the missing ones
// where their neighbours say they should be. Repeats until nothing new turns up.
function complete(d, map, w, h, marks) {
  const nx = marks.findIndex((m, i) => i && m.y > marks[0].y), near = id => [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].map(([i, j]) => [id % nx + i, (id / nx | 0) + j]).filter(([i, j]) => i >= 0 && i < nx && j >= 0 && j < marks.length / nx).map(([i, j]) => j * nx + i);
  let main = null;
  for (let round = 0; round < 6; round++) {
    const fit = robustHomography(...pairs(map, marks), .012); if (!fit || fit.inliers < 12) return null;
    main = invert(fit.m); if (!main) return null;
    const home = id => marks[id].corners.map(c => apply(main, c)), off = id => { const a = centre(map.get(id)), b = centre(home(id)); return [a[0] - b[0], a[1] - b[1]]; }, size = id => Math.hypot(home(id)[0][0] - home(id)[1][0], home(id)[0][1] - home(id)[1][1]);
    const offs = new Map([...map.keys()].map(id => [id, off(id)])), like = (a, b, t) => Math.hypot(a[0] - b[0], a[1] - b[1]) < t;
    for (const [id, o] of offs) { const s = size(id); if (!(Math.hypot(...o) < s * .15) && !(Math.hypot(...o) < s * 4 && near(id).some(n => offs.has(n) && like(offs.get(n), o, s * .25)))) map.delete(id); }
    let fresh = 0;
    for (const { id } of marks) {
      if (map.has(id)) continue;
      const tries = [[0, 0]]; for (const n of near(id)) if (map.has(n) && offs.has(n) && !tries.some(t => like(t, offs.get(n), 1.5))) tries.push(offs.get(n));
      let best = null;
      for (const [x, y] of tries) {
        let q = home(id).map(c => [c[0] + x, c[1] + y]); if (q.some(c => c[0] < 2 || c[1] < 2 || c[0] > w - 3 || c[1] > h - 3)) continue;
        const was = q, s = size(id); q = sharpen(d, w, h, q); if (!q || q.some((c, i) => !c || Math.hypot(c[0] - was[i][0], c[1] - was[i][1]) > s * .12)) continue;
        const t = read(d, w, h, q, marks[id].code); if (t && (!best || t.clean > best.clean)) best = { ...t, q };
      }
      if (best) { map.set(id, best.q); fresh++; }
    }
    if (!fresh) break;
  }
  return main;
}

// a and b: photos of the sheet and of its opposite, in either order, taken just before and just after the plain one.
// Returns where each marker is in a, the movement from a to b (M), and how far that is (frame heights).
// guess: for the fine sheet, roughly where each marker should be.
export function locate(a, b, w, h, marks, guess = null) {
  const find = g => (guess ? findRepeats(g, w, h, marks, guess) : findTags(g, w, h, marks.length));
  // Movement: from markers readable in both photos if there are enough, otherwise from the broad light and shade.
  const step = (p, q) => {
    const ids = [...p.keys()].filter(id => q.has(id)); if (ids.length < 5) return null;
    const mid = k => ids.map(id => q.get(id)[0][k] - p.get(id)[0][k]).sort((x, y) => x - y)[ids.length >> 1];
    return [1, 0, mid(0), 0, 1, mid(1), 0, 0, 1];
  };
  let M = step(find(a), find(flip(b))) || step(find(flip(a)), find(b));
  if (!M) { const [dx, dy] = drift(a, b, w, h); M = [1, 0, dx, 0, 1, dy, 0, 0, 1]; }
  let d = contrast(a, b, M, w, h), map = find(d), other = null;
  if (map.size < 8) { other = flip(d); const m = find(other); if (m.size > map.size) map = m; else other = null; }
  const turned = !!other, nothing = { tags: new Map(), moved: Infinity }; if (other) d = other;
  if (map.size < 5) return nothing;
  const second = turned ? b : flip(b), first = turned ? flip(a) : a;
  // Find the same markers in the other photo, which gives the exact movement; then take the difference again, properly lined up.
  const to = new Map();
  for (const [id, q] of map) { const p = q.map(c => apply(M, c)), s = sharpen(second, w, h, p), size = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (s && s.every((c, i) => c && Math.hypot(c[0] - p[i][0], c[1] - p[i][1]) < size * .2) && read(second, w, h, s, marks[id].code)) to.set(id, s); }
  const ids = [...to.keys()], better = ids.length > 7 && fitPixels(ids.flatMap(id => map.get(id)), ids.flatMap(id => to.get(id)), h);
  if (better && better.inliers > 20) {
    M = better.m; d = contrast(a, b, M, w, h); if (turned) d = flip(d);
    const again = find(d); if (again.size >= map.size) map = again;
  }
  for (const [id, q] of find(first)) if (!map.has(id)) map.set(id, q);
  if (!complete(d, map, w, h, marks)) return nothing;
  const c = [w / 2, h / 2], e = apply(M, c);
  return { tags: map, M, moved: Math.hypot(e[0] - c[0], e[1] - c[1]) / h };
}
function fitPixels(from, to, h, tol = .003) {
  const s = p => [p[0] / h, p[1] / h], f = robustHomography(from.map(s), to.map(s), tol); if (!f) return null;
  const m = f.m; return { inliers: f.inliers, m: [m[0], m[1], m[2] * h, m[3], m[4], m[5] * h, m[6] / h, m[7] / h, m[8]] };
}

// The movement from photo a to the plain photo. The sheet and its opposite add up to an evenly lit room, which can be
// matched to the plain photo patch by patch. Without this we would have to assume the phone moved at a steady speed.
// about: a good first guess, if there is one; otherwise halfway between the two.
export function toPlain(a, b, M, plain, w, h, about = null) {
  const half = about || M.map((v, i) => (v + [1, 0, 0, 0, 1, 0, 0, 0, 1][i]) / 2), even = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [u, v] = apply(M, [x + .5, y + .5]); even[y * w + x] = u > 1 && v > 1 && u < w - 2 && v < h - 2 ? (a[y * w + x] + pick(b, w, h, u, v)) / 2 : a[y * w + x]; }
  const R = 22, S = 3, side = R * 2 / S + 1 | 0, n = side * side, from = [], to = [], reach = about ? 9 : Math.ceil(Math.hypot(M[2] + (M[0] - 1) * w / 2 + M[1] * h / 2, M[5] + M[3] * w / 2 + (M[4] - 1) * h / 2) * .6) + 5;
  const patch = (g, cx, cy, out) => { let s = 0, k = 0; for (let j = -R; j <= R; j += S) for (let i = -R; i <= R; i += S) s += out[k++] = pick(g, w, h, cx + i, cy + j); s /= k; let v = 0; for (let i = 0; i < k; i++) { out[i] -= s; v += out[i] ** 2; } return Math.sqrt(v); };
  const p = new Float32Array(n + side * 2), q = new Float32Array(n + side * 2), edge = R + 3;
  for (let gy = 0; gy < 9; gy++) for (let gx = 0; gx < 16; gx++) {
    const x = edge + (w - 2 * edge) * (gx + .5) / 16, y = edge + (h - 2 * edge) * (gy + .5) / 9, pv = patch(even, x, y, p); if (pv < 3 * side) continue; // too smooth to match
    const [x0, y0] = apply(half, [x, y]), like = (dx, dy) => { const X = x0 + dx, Y = y0 + dy; if (X < edge || Y < edge || X > w - edge || Y > h - edge) return -1; const qv = patch(plain, X, Y, q); let s = 0; for (let i = 0; i < n; i++) s += p[i] * q[i]; return s / (pv * qv + 1); };
    let best = [-1, 0, 0]; const at = (dx, dy) => { const c = like(dx, dy); if (c > best[0]) best = [c, dx, dy]; };
    for (let dy = -reach; dy <= reach; dy += 4) for (let dx = -reach; dx <= reach; dx += 4) at(dx, dy);
    for (const s of [2, 1]) { const [, bx, by] = best; for (const i of [-s, 0, s]) for (const j of [-s, 0, s]) if (i || j) at(bx + i, by + j); }
    if (best[0] < .85) continue;
    const [c, dx, dy] = best, part = (l, r) => { const k = l + r - 2 * c; return k < 0 ? Math.max(-.5, Math.min(.5, (l - r) / k / 2)) : 0; };
    from.push([x, y]); to.push([x0 + dx + part(like(dx - 1, dy), like(dx + 1, dy)), y0 + dy + part(like(dx, dy - 1), like(dx, dy + 1))]);
  }
  // Few patches can fix a shift but not a tilt.
  const fit = from.length > 11 && fitPixels(from, to, h); if (fit && fit.inliers > 9 && fit.inliers > from.length * .4) return { m: fit.m, sure: true };
  if (from.length < 4) return { m: half, sure: false };
  const gap = k => from.map((f, i) => to[i][k] - apply(half, f)[k]).sort((x, y) => x - y)[from.length >> 1];
  return { m: mul([1, 0, gap(0), 0, 1, gap(1), 0, 0, 1], half), sure: true };
}
// The same movement worked out from two sets of markers, by way of the projector: from photo one to photo two.
export function bridge(one, marks1, two, marks2) {
  const f = robustHomography(...pairs(one, marks1), .012), t = robustHomography(...pairs(two, marks2), .012), back = t && invert(t.m); return f && back ? mul(back, f.m) : null;
}
export const carry = (tags, m) => new Map([...tags].map(([id, q]) => [id, q.map(c => apply(m, c))]));
// Where the fine sheet's markers should be, going by the first sheet: the main surface, plus what the nearest marker shows.
export function expect(fine, tags, marks) {
  const fit = robustHomography([...tags.values()].flat(), [...tags.keys()].flatMap(id => marks[id].corners), .012), main = fit && invert(fit.m); if (!main) return null;
  const known = [...tags].map(([id, q]) => { const s = centre(marks[id].corners), c = centre(q), e = apply(main, s); return { s, off: [c[0] - e[0], c[1] - e[1]] }; });
  return fine.map(m => { const s = centre(m.corners); let best = null, bd = 9; for (const k of known) { const d = Math.hypot((k.s[0] - s[0]) * m.aspect, k.s[1] - s[1]); if (d < bd) { bd = d; best = k; } } return m.corners.map(c => { const e = apply(main, c); return [e[0] + best.off[0], e[1] + best.off[1]]; }); });
}

// The share of the sheet still readable in the plain photo: near 0 when the wall had really changed by then.
export const ghost = (plain, w, h, marks) => Math.max(findTags(plain, w, h, marks.length).size, findTags(flip(plain), w, h, marks.length).size) / marks.length;
