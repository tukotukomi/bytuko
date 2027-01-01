// The scan, in a pretend room. Cases run side by side: node test-scan.mjs
import assert from 'node:assert'; import { spawn } from 'node:child_process';
import * as g from './geom.js?v=4'; import { sheet, dark, locate, toPlain, carry, expect, bridge, ghost } from './tags.js?v=4'; import { shoot, reseed, sheetLight, truth, things, wall } from './sim.mjs';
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
// Order on the day: sheet, plain light, opposite, then the fine sheet and its opposite, with the phone moving throughout.
const WHEN = .2, a = shot(sheetLight(marks, dark, swap), -.5), b = shot(sheetLight(marks, dark, !swap), .5), plain = shot(() => 1, WHEN), one = locate(a, b, w, h, marks);
assert(one.tags.size >= 60, `${name}: only ${one.tags.size}`);
const tags = carry(one.tags, toPlain(a, b, one.M, plain, w, h).m), fine = sheet(shape, true), c = shot(sheetLight(fine, dark, swap), 1.1), d = shot(sheetLight(fine, dark, !swap), 1.9), two = locate(c, d, w, h, fine, expect(fine, tags, marks));
const about = two.M && bridge(two.tags, fine, tags, marks), more = about ? carry(two.tags, toPlain(c, d, two.M, plain, w, h, about).m) : new Map();
const lean = tilt + turn * WHEN, off = [shake * WHEN, -shake * WHEN * .7], px = (p, q) => Math.hypot((p[0] - q[0]) * 1920, (p[1] - q[1]) * 1080);
const at = ([x, y]) => { const X = x - off[0] - w / h / 2, Y = y - off[1] - .5, c = Math.cos(lean), s = Math.sin(lean); return [(X * c + Y * s) / back + w / h / 2, (Y * c - X * s) / back + .5]; }; // room -> plain photo
const list = (t, m) => [...t].map(([id, q]) => ({ at: q.map(c => [c[0] / h, c[1] / h]), to: m[id].corners })), seen = [...list(tags, marks), ...list(more, fine)], fit = g.robustHomography(seen.flatMap(d => d.at), seen.flatMap(d => d.to), .012);
const flat = Math.max(...[[.4, .2], [.9, .5], [1.45, .85]].map(p => px(g.apply(fit.m, at(p)), g.apply(wall, p))));
const fixed = things.map(({ box: [l, t, r, d] }) => { const e = .004, poly = [[l + e, t + e], [r - e, t + e], [r - e, d - e], [l + e, d - e]], s = g.settle(poly.map(at), seen, fit.m) || g.IDENT; return Math.max(...poly.map(p => px(g.apply(s, g.apply(fit.m, at(p))), truth(...p)))); });
const clean = ghost(plain, w, h, marks), dirty = ghost(a, w, h, marks);
console.log(`${name}: ${tags.size}/112 and ${more.size}/${fine.length} markers; worst corner: wall ${flat.toFixed(1)}, big ${fixed[0].toFixed(1)}, medium ${fixed[1].toFixed(1)}, small ${fixed[2].toFixed(1)}, tiny ${fixed[3].toFixed(1)} px of 1920`);
assert(more.size > fine.length * .5, name); assert(flat < 5 && fixed.slice(0, 3).every(f => f < 8), name); // tiny things can't hold a whole marker: Line up is for those
assert(clean < .02 && dirty > .1, `plain photo check: ${clean} ${dirty}`);
