import assert from 'node:assert';
import * as g from './geom.js?v=5';
const near = (a, b, e) => assert(Math.hypot(a[0] - b[0], a[1] - b[1]) < e, `${a} vs ${b}`);
// homography, inverse, and one dot knocked off the wall
const H = [1.3, .1, -.2, .05, 1.2, -.1, .12, -.08, 1];
const src = [.1, .5, .9].flatMap(y => [.1, .5, .9].map(x => [x * 1.6, y])), dst = src.map(p => g.apply(H, p));
near(g.apply(g.homography(src, dst), [.7, .3]), g.apply(H, [.7, .3]), 1e-6);
near(g.apply(g.invert(H), g.apply(H, [.7, .3])), [.7, .3], 1e-9);
dst[4] = [dst[4][0] + .2, dst[4][1]];
const r = g.robustHomography(src, dst, .01);
assert.equal(r.inliers, 8); near(g.apply(r.m, [.7, .3]), g.apply(H, [.7, .3]), 1e-6);
// outlines
const W = 80, mk = fn => { const f = new Float32Array(W * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) f[y * W + x] = fn(x, y); return f; };
const disc = g.contour(mk((x, y) => 20 - Math.hypot(x - 40, y - 40)), W, W);
assert(Math.abs(Math.abs(g.area(disc)) - Math.PI * 400) < 12);
assert.equal(g.tidy(disc).kind, 'round');
const box = g.contour(mk((x, y) => Math.min(20 - Math.abs(x - 40 - (y - 40) * .15), 28 - Math.abs(y - 40))), W, W);
assert.equal(g.tidy(box).kind, 'quad');
const ell = g.contour(mk((x, y) => ((x > 10 && x < 30 && y > 10 && y < 70) || (x > 10 && x < 70 && y > 50 && y < 70) ? 1 : -1)), W, W);
assert.equal(g.tidy(ell).kind, 'free');
// object running off the edge still closes
assert(Math.abs(g.area(g.contour(mk(x => 30 - x), W, W))) > 2000);
// outlines: start a few pixels off, end on the edge, in spite of texture
{
  const w = 800, h = 450, real = { quad: [[200, 100], [420, 112], [410, 330], [190, 320]], free: Array.from({ length: 60 }, (_, i) => { const t = i / 60 * 2 * Math.PI, r = 90 + 18 * Math.sin(3 * t); return [600 + r * Math.cos(t), 220 + r * Math.sin(t)]; }) }, img = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img[y * w + x] = (g.inside(real.quad, x + .5, y + .5) ? 150 : g.inside(real.free, x + .5, y + .5) ? 60 : 100) + 4 * Math.sin(x * .7) * Math.sin(y * .9) + Math.random() * 6;
  const dist = (p, poly) => Math.min(...poly.map((a, i) => { const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }));
  for (const [kind, poly] of Object.entries(real)) {
    const rough = poly.map(([x, y], i) => [(x + 3 * Math.cos(i * 1.9)) / h, (y + 3 * Math.sin(i * 1.3)) / h]), off = q => q.map(p => dist([p[0] * h, p[1] * h], poly)).reduce((s, v) => s + v, 0) / q.length, before = off(rough), after = off(g.hug(rough, kind, img, w, h));
    console.log(`${kind} outline: ${before.toFixed(1)} -> ${after.toFixed(1)} px off`); assert(after < 1 && after < before * .6);
  }
  assert.deepEqual(g.hug(real.quad.map(p => [p[0] / h, p[1] / h]), 'quad', new Float32Array(w * h).fill(90), w, h).map(p => p.map(v => Math.round(v * h))), real.quad); // no edges: leave it
}
console.log('geometry ok');
