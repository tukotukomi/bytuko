import assert from 'node:assert';
import * as g from './geom.js';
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
// the scan: a tilted wall with two objects standing in front of it, patchy paint, and noise
const w = 960, h = 540, dots = g.dotGrid(false), wall = g.homography([[.25, .12], [1.55, .06], [1.6, .93], [.2, .88]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
const things = [{ box: [.45, .3, .8, .75], move: [1.02, 0, .03, 0, 1.01, -.01, 0, 0, 1] }, { box: [1, .45, 1.3, .8], move: [1, 0, -.045, 0, 1, .012, 0, 0, 1] }];
const where = new Float32Array(w * h * 2), paint = new Float32Array(w * h);
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  const x = (i + .5) / h, y = (j + .5) / h, t = things.find(({ box: b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3]);
  let q = g.apply(wall, [x, y]); if (t) q = g.apply(t.move, q);
  where.set(q, (j * w + i) * 2); paint[j * w + i] = .35 + .6 * ((Math.floor(x * 9) + Math.floor(y * 7)) % 3) / 2;
}
const shoot = list => Float32Array.from(paint, (p, k) => {
  const u = where[k * 2], v = where[k * 2 + 1]; let l = .08;
  if (u > 0 && u < 1 && v > 0 && v < 1) { l += .01; if (list === 'light') l += .75; else for (const d of list) if (Math.hypot((u - d[0]) * 16 / 9, v - d[1]) < .026) { l += .85; break; } }
  return Math.min(255, 240 * p * l + Math.random() * 10);
});
const bits = Array.from({ length: g.BITS }, (_, b) => [shoot(g.litIn(dots, b, false)), shoot(g.litIn(dots, b, true))]);
const seen = g.readDots({ dark: shoot([]), all: shoot(dots), full: shoot('light'), bits }, w, h, dots).map(d => ({ ...d, at: [d.at[0] * w / h, d.at[1]] }));
const wrong = seen.filter(d => { const k = Math.floor(d.at[1] * h) * w + Math.floor(d.at[0] * h); return Math.hypot(where[k * 2] - d.to[0], where[k * 2 + 1] - d.to[1]) > .02; });
assert(seen.length >= 40, `only ${seen.length} dots`); assert.equal(wrong.length, 0);
const fit = g.robustHomography(seen.map(d => d.at), seen.map(d => d.to), .012), px = (p, q) => Math.hypot((p[0] - q[0]) * 1920, (p[1] - q[1]) * 1080);
const flat = [[.4, .2], [.9, .5], [1.45, .85]].map(p => px(g.apply(fit.m, p), g.apply(wall, p)));
assert(Math.max(...flat) < 5, `wall off by ${flat}`);
const report = things.map(({ box: [a, b, c, d], move }) => {
  const poly = [[a, b], [c, b], [c, d], [a, d]], s = g.settle(poly, seen, fit.m), mid = [(a + c) / 2, (b + d) / 2], truth = g.apply(move, g.apply(wall, mid));
  assert(s); const before = px(g.apply(fit.m, mid), truth), after = Math.max(px(g.apply(s, g.apply(fit.m, mid)), truth), ...poly.map(p => px(g.apply(s, g.apply(fit.m, p)), g.apply(move, g.apply(wall, p))) / 2));
  assert(after < 8, `object off by ${after}`); return `${before.toFixed(0)} -> ${after.toFixed(1)} px`;
});
assert.equal(g.settle([[.3, .15], [.42, .15], [.42, .28], [.3, .28]], seen, fit.m), null); // flat on the wall: leave it alone
assert.deepEqual(g.readDots({ dark: shoot([]), all: shoot([]), full: shoot('light'), bits }, w, h, dots), []);
console.log(`scan: ${seen.length} of ${dots.length} dots, ${fit.inliers} on the wall, wall within ${Math.max(...flat).toFixed(1)} px, objects ${report.join(', ')}`);
