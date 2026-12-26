import * as THREE from 'three';

// Ollie, the fun by tuko astronaut: a retro space suit gone hippie. His mirrored visor stays shut,
// so nobody has ever seen his face.
// Shared by every fun by tuko game: the same parts are in farmhop/game.js and the
// portfolio's highlands/avatars.js, so keep the three in step.
// Model units match the Farm Hop hoppers (about 1.1 tall, facing -z). `b` is a builder
// with ball, hiBall, cap, cone, cyl, rbox and torus.
export const OL = { SUIT: 0xfff1d8, SUIT_D: 0xecd6b0, ORANGE: 0xff8a3d, YEL: 0xffc93c, TEAL: 0x35b8a8, TEAL_D: 0x23897f, PINK: 0xff6fa8, PURPLE: 0x9b6bff, GOLD: 0xe8a92e, K: 0x3a2430, W: 0xffffff };
const DYE = [0xff7a4a, 0xffc93c, 0x5fcf8a, 0x3fb4e8, 0x9b6bff, 0xff6fa8];
// a daisy lying flat on a surface that faces -z (dir -1) or +z (dir 1)
export function daisy(b, x, y, z, r, dir = -1, petal = OL.W) {
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.ball(r * 0.42, r * 0.42, r * 0.16, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, z, petal); }
  b.ball(r * 0.36, r * 0.36, r * 0.22, x, y, z + dir * r * 0.1, OL.YEL);
}
// the same daisy on a surface that faces sideways (s: -1 left, 1 right)
export function daisySide(b, s, x, y, z, r) {
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.ball(r * 0.18, r * 0.42, r * 0.42, x, y + Math.sin(a) * r * 0.62, z + Math.cos(a) * r * 0.62, OL.W); }
  b.ball(r * 0.24, r * 0.36, r * 0.36, x + s * r * 0.1, y, z, OL.YEL);
}
// one leg: moon boot and flared bell-bottom, with the foot at (x, y)
export function ollieLeg(b, x, y, lean = 0) {
  b.ball(0.078, 0.05, 0.11, x, y + 0.045, -0.03, OL.ORANGE).ball(0.082, 0.02, 0.114, x, y + 0.015, -0.03, OL.K);
  const cx = x - Math.sin(lean) * 0.07;
  b.cyl(0.058, 0.108, 0.15, cx, y + 0.145, 0, (px, py, pz) => DYE[((Math.floor(Math.atan2(pz, px - cx) / Math.PI * 5 + 10.2) % 6) + 6) % 6], 0, 0, lean);   // rainbow stripes down the flare
  b.torus(0.1, 0.016, Math.PI * 2, x, y + 0.08, 0, OL.SUIT, Math.PI / 2, 0, 0);
}
export function ollieBody(b, y = 0.36) {
  // the tie-dye: a rainbow swirl that starts at his heart
  b.hiBall(0.18, 0.18, 0.15, 0, y, 0, (px, py) => { const dx = px + 0.03, dy = py - y - 0.03, s = Math.atan2(dy, dx) / (Math.PI * 2) + Math.hypot(dx, dy) * 5.5; return DYE[((Math.floor(s * 6) % 6) + 6) % 6]; });
  b.torus(0.165, 0.026, Math.PI * 2, 0, y - 0.105, 0, OL.K, Math.PI / 2, 0, 0, 1, 0.84, 1).ball(0.035, 0.03, 0.02, 0, y - 0.105, -0.15, OL.GOLD);    // belt
  b.torus(0.125, 0.034, Math.PI * 2, 0, y + 0.17, 0, OL.SUIT_D, Math.PI / 2, 0, 0);                             // the neck ring his helmet locks onto
  b.rbox(0.27, 0.27, 0.13, 0, y + 0.03, 0.18, OL.TEAL, 0.045).rbox(0.2, 0.05, 0.14, 0, y + 0.17, 0.18, OL.TEAL_D, 0.02);                    // life-support pack
  for (const s of [-1, 1]) b.cap(0.035, 0.16, s * 0.155, y + 0.03, 0.19, OL.ORANGE).cap(0.018, 0.17, s * 0.1, y + 0.07, -0.115, OL.TEAL_D, 0.25, 0, -s * 0.12);
  daisy(b, 0, y + 0.02, 0.25, 0.095, 1);
}
// one arm hanging from the shoulder; (x, y) is its middle
export function ollieArm(b, s, x, y, lean = s * 0.25) {
  const c = Math.cos(lean), n = Math.sin(lean), at = (d) => [x - n * d, y + c * d];
  b.cap(0.05, 0.12, x, y, -0.02, OL.SUIT, 0, 0, lean);
  [[0.045, OL.PINK], [0.018, OL.ORANGE], [-0.009, OL.YEL], [-0.036, OL.TEAL]].forEach(([d, col]) => { const [ax, ay] = at(d); b.torus(0.047, 0.013, Math.PI * 2, ax, ay, -0.02, col, Math.PI / 2, lean, 0); });
  const [hx, hy] = at(-0.11); b.ball(0.052, 0.052, 0.052, hx, hy, -0.025, OL.ORANGE);
}
export function ollieHead(b, y = 0.74) {
  b.hiBall(0.275, 0.26, 0.255, 0, y + 0.03, 0.065, 0xfffaf0);                             // the helmet shell
  const SUNSET = [0x5b3fd0, 0xa845d8, 0xff5f9e, 0xff8a3d, 0xffd24a].map(c => new THREE.Color(c));
  b.hiBall(0.216, 0.19, 0.175, 0, y + 0.005, -0.085, (px, py) => { const k = Math.min(3.999, Math.max(0, (y + 0.17 - py) / 0.34 * 4)), n = Math.floor(k); return SUNSET[n].clone().lerp(SUNSET[n + 1], k - n); });   // the visor: a mirrored cosmic sunset
  b.torus(0.216, 0.032, Math.PI * 2, 0, y + 0.01, -0.105, OL.YEL, 0, 0, 0, 1, 0.94, 1);        // its rim
  b.ball(0.062, 0.028, 0.012, -0.085, y + 0.1, -0.222, OL.W, -0.5, 0.35, 0.5).ball(0.018, 0.016, 0.01, -0.148, y + 0.045, -0.212, OL.W, -0.2, 0.6, 0);        // two glints
  [[-0.052, OL.PINK], [0, OL.ORANGE], [0.052, OL.TEAL]].forEach(([x, col]) => b.torus(0.264, 0.022, Math.PI * 0.72, x, y + 0.03, 0.068, col, 0, -Math.PI / 2, 0));   // racing stripes over the top
  for (const s of [-1, 1]) { b.ball(0.035, 0.09, 0.09, s * 0.262, y + 0.03, 0.05, OL.PURPLE); daisySide(b, s, s * 0.3, y + 0.03, 0.05, 0.075); }      // daisies over his ears
}
// the daisy on a spring that he uses for an antenna; it wobbles, so it is its own mesh, rooted at 0
export function ollieAntenna(b) { b.cap(0.01, 0.13, 0, 0.07, 0, OL.K); daisy(b, 0, 0.17, 0, 0.055, -1); daisy(b, 0, 0.17, 0.008, 0.055, 1); }
