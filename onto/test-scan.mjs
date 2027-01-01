// The scan, in a pretend room. Cases run side by side: node test-scan.mjs
import assert from 'node:assert'; import { spawn } from 'node:child_process';
import * as g from './geom.js?v=3'; import { sheet, dark, locate, ghost } from './tags.js?v=3'; import { shoot, reseed, sheetLight, truth, things, wall } from './sim.mjs';
const CASES = {
  'dark room, still': {}, 'lamp on, handheld': { room: .5, shake: .02 }, 'bright room': { room: 5, shake: .01 }, 'shaky hand': { room: .5, shake: .06 },
  'phone tilted 8 degrees': { room: .5, shake: .01, tilt: .14 }, 'turning while it shoots': { room: .5, shake: .01, turn: .02 }, 'further back': { room: .5, shake: .01, back: 1.5 }, 'grainy camera': { room: 2, shake: .01, noise: 6 }, 'photos swapped by a slow projector': { room: .5, shake: .01, swap: true },
  'phone-shaped picture': { shake: .03, shape: 844 / 390 }, 'phone-shaped, bright': { room: 3, shake: .02, shape: 844 / 390 }, 'phone-shaped, lamp': { room: .5, shake: .01, shape: 844 / 390 }
};
if (!process.argv[2]) {
  const names = Object.keys(CASES); let bad = 0;
  const next = () => { const n = names.shift(); if (!n) return; return new Promise(ok => { const p = spawn(process.execPath, [process.argv[1], n], { stdio: 'inherit' }); p.on('exit', c => { bad += !!c; ok(); }); }).then(next); };
  await Promise.all(Array.from({ length: 4 }, next)); process.exit(bad ? 1 : 0);
}
const name = process.argv[2], { room = .05, shake = 0, tilt = 0, turn = 0, back = 1, noise = 3, swap = false, shape = 16 / 9 } = CASES[name], w = 1600, h = 900, marks = sheet(shape); reseed(7);
const shot = (light, t) => shoot(light, { w, h, room, noise, back, tilt: tilt + turn * t, at: [shake * t, -shake * t * .7] });
const a = shot(sheetLight(marks, dark, swap), -.5), b = shot(sheetLight(marks, dark, !swap), .5), { tags, moved } = locate(a, b, w, h, marks);
const real = ([x, y]) => { const X = (x / h - w / h / 2) * back, Y = (y / h - .5) * back; return truth(X * Math.cos(tilt) - Y * Math.sin(tilt) + w / h / 2, X * Math.sin(tilt) + Y * Math.cos(tilt) + .5); };
const px = (p, q) => Math.hypot((p[0] - q[0]) * 1920, (p[1] - q[1]) * 1080), err = [...tags].flatMap(([id, q]) => q.map((c, i) => px(real(c), marks[id].corners[i]))).sort((x, y) => x - y);
const at = ([x, y]) => { const X = x - w / h / 2, Y = y - .5, c = Math.cos(-tilt), s = Math.sin(-tilt); return [(X * c - Y * s) / back + w / h / 2, (X * s + Y * c) / back + .5]; }; // room -> photo
const seen = [...tags].map(([id, q]) => ({ at: q.map(c => [c[0] / h, c[1] / h]), to: marks[id].corners })), fit = g.robustHomography(seen.flatMap(d => d.at), seen.flatMap(d => d.to), .012);
assert(tags.size >= 60, `${name}: only ${tags.size}`);
const flat = Math.max(...[[.4, .2], [.9, .5], [1.45, .85]].map(p => px(g.apply(fit.m, at(p)), g.apply(wall, p))));
const fixed = things.map(({ box: [l, t, r, d], move }) => { const poly = [[l, t], [r, t], [r, d], [l, d]], m = [(l + r) / 2, (t + d) / 2], s = g.settle(poly.map(at), seen, fit.m), to = g.apply(move, g.apply(wall, m)), p = g.apply(fit.m, at(m)); return [px(p, to), px(s ? g.apply(s, p) : p, to)]; });
const clean = ghost(shot(() => 1, 0), w, h, marks), dirty = ghost(a, w, h, marks);
console.log(`${name}: ${tags.size} of 112 markers, middle error ${err[err.length >> 1].toFixed(1)} px, wall ${flat.toFixed(1)} px, objects ${fixed.map(f => f.map(v => v.toFixed(0)).join(' -> ')).join(', ')} px`);
assert(flat < 8 && fixed.every(f => f[1] < 12), name); assert(clean < .02 && dirty > .1, `plain photo check: ${clean} ${dirty}`); assert(g.settle([[.3, .15], [.42, .15], [.42, .28], [.3, .28]].map(at), seen, fit.m) === null || tilt || turn);
