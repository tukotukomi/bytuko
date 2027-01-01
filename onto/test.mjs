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
// dot finding, with noise
const n = 200, m = 120, dark = new Float32Array(n * m).map(() => 30 + Math.random() * 8);
const lit = dark.map((v, i) => v + Math.random() * 8 + 90 * Math.exp(-((i % n - 63) ** 2 + (((i / n) | 0) - 41) ** 2) / 18));
const dot = g.findDot(dark, lit, n, m); near([dot[0] * n, dot[1] * m], [63.5, 41.5], .6);
assert.equal(g.findDot(dark, dark.map(v => v + 60), n, m), null);
assert.equal(g.findDot(dark, dark, n, m), null);
console.log('geometry ok');
