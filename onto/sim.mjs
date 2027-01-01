// A pretend room for the tests: patchy wall, two objects standing off it, a moving phone, room light, blur and noise.
import * as g from './geom.js?v=6';
export const wall = g.homography([[.25, .12], [1.55, .06], [1.6, .93], [.2, .88]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
export const things = [{ box: [.45, .3, .8, .75], move: [1.02, 0, .03, 0, 1.01, -.01, 0, 0, 1] }, { box: [1, .45, 1.3, .8], move: [1, 0, -.045, 0, 1, .012, 0, 0, 1] }, { box: [.86, .2, .98, .33], move: [1, 0, .03, 0, 1, 0, 0, 0, 1] }, { box: [.3, .78, .37, .85], move: [1, 0, .03, 0, 1, 0, 0, 0, 1] }];
export const truth = (x, y) => { const t = things.find(({ box: b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3]), q = g.apply(wall, [x, y]); return t ? g.apply(t.move, q) : q; };
let roll = 1; const rnd = () => (roll = roll * 16807 % 2147483647) / 2147483647;
export const reseed = n => { roll = n; };
// light(u, v) -> 0..1 from the projector; room: room light compared with the projector's white; at: phone position, scene units
export function shoot(light, { w = 1600, h = 900, room = .1, at = [0, 0], noise = 3, tilt = 0, back = 1, lens = 0 } = {}) {
  const o = new Float32Array(w * h), gain = 150 / (.6 * (room + .8));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X0 = (i + .5) / h - w / h / 2, Y0 = (j + .5) / h - .5, bend = back * (1 + lens * (X0 * X0 + Y0 * Y0)), X = X0 * bend, Y = Y0 * bend, c = Math.cos(tilt), s = Math.sin(tilt);
    const x = X * c - Y * s + w / h / 2 + at[0], y = X * s + Y * c + .5 + at[1], [u, v] = truth(x, y);
    const paint = .35 + .6 * ((Math.floor(x * 4) + Math.floor(y * 3.5)) % 3) / 2 + .05 * Math.sin(x * 90) * Math.sin(y * 70), on = u > 0 && u < 1 && v > 0 && v < 1;
    o[j * w + i] = paint * (room + (on ? .02 + .98 * light(u, v) : 0)) * gain;
  }
  const b = new Float32Array(w * h); // lens and projector softness, then sensor noise
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { let s = 0; for (let q = -w; q <= w; q += w) for (let p = -1; p < 2; p++) s += o[j * w + i + q + p]; b[j * w + i] = Math.max(0, Math.min(255, Math.round(s / 9 + (rnd() + rnd() + rnd() - 1.5) * 2 * noise))); }
  return b;
}
// The sheet of markers, or its opposite, as light.
export const sheetLight = (marks, dark, flip) => {
  const a = marks[0], nx = marks.findIndex((m, i) => i && m.y > a.y), dx = marks[1].x - a.x, dy = marks[nx].y - a.y;
  return (u, v) => {
    const x = u * a.aspect - a.x, y = v - a.y, i = Math.floor(x / dx), j = Math.floor(y / dy), c = Math.floor((x - i * dx) / a.cell), r = Math.floor((y - j * dy) / a.cell);
    return (i >= 0 && j >= 0 && i < nx && j < marks.length / nx && c < 6 && r < 6 && dark(marks[j * nx + i].code, c, r)) !== flip ? 0 : 1;
  };
};
