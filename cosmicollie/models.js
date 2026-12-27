// Everything you can see: Ollie on his board, planets, stars, the sleepy black hole and
// the starlight river they ride on. Same toy look as Farm Hop: rounded shapes, three-step
// toon light and plum ink outlines.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OL, ollieLeg, ollieBody, ollieHead, ollieAntenna } from './ollie.js';
import { WORLDS } from './worlds.js';

export const RAINBOW = [0xff8a3d, 0xffc93c, 0xc6dc45, 0x55cc6a, 0x45a9f5, 0x9b6bff];
export let W = WORLDS[0];             // the galaxy you are in
export const setWorld = i => { W = WORLDS[i]; HALF = W.half || 10; };

// ---------- the slope ----------
// The river is described in its own coordinates: d metres along it and u metres across.
// It bends through space, so the world position is (curve(d) + u, height(u, d), -d).
export const START = -70;
export let HALF = 10;                 // from the middle to the edge; each galaxy can have its own
export let LEN = 1500;                // grows as the galaxy is upgraded
export const setLength = n => { LEN = n; };
export const curve = d => W.curve(d), curveSlope = d => W.curveSlope(d);
// The half-pipe's wall: how high it is and how steep, u metres from the middle, and the same measured
// along the surface (L metres from the middle, always positive).
export const wall = u => { const x = W.pipe ? Math.min(Math.abs(u), HALF) - W.pipe.flat : 0; return x > 0 ? W.pipe.R - Math.sqrt(W.pipe.R ** 2 - x * x) : 0; };
export const wallTilt = u => { const x = W.pipe ? Math.min(Math.abs(u), HALF) - W.pipe.flat : 0; return x > 0 ? Math.asin(x / W.pipe.R) * Math.sign(u) : 0; };
export const pipeSpan = () => W.pipe.flat + W.pipe.R * Math.asin((HALF - W.pipe.flat) / W.pipe.R);
export const surfU = L => L <= W.pipe.flat ? L : W.pipe.flat + W.pipe.R * Math.sin((L - W.pipe.flat) / W.pipe.R);
// A jump off the lip goes a little way out and comes back in over the wall. x: 0 at the lip, 1 back level with it.
export const LIP = 0.5, pipeU = x => HALF - LIP + 0.8 * Math.sin(Math.PI * x) - x - 2 * x * x;
export function height(u, d) {
  if (W.pipe) { const e = Math.max(0, (d - (LEN - 34)) / 34); return -0.26 * d + W.swell(u, d) + wall(u) + e * e * 15; }
  const t = Math.min(1.2, Math.abs(u) / HALF), end = Math.max(0, (d - (LEN - 34)) / 34);
  return -0.26 * d + W.swell(u, d) + W.side * t ** 4 + end * end * 15;
}
export const place = (v, u, d, up = 0) => v.set(curve(d) + u, height(u, d) + up, -d);

// ---------- materials ----------
const RAMP = (() => {
  const t = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = o => new THREE.MeshToonMaterial({ gradientMap: RAMP, vertexColors: true, ...o });
export const SOLID = toon();
export const DIM = toon({ color: 0x8d83bd });      // planets that are still too big for you
// The ink outline: the model again, inside out and puffed up a little along its normals.
export const INK = new THREE.MeshBasicMaterial({ color: 0x24123a, side: THREE.BackSide });
INK.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
    vec4 op = vec4(transformed, 1.); vec3 on = normal;
    #ifdef USE_INSTANCING
      op = instanceMatrix * op; on = mat3(instanceMatrix) * on;
    #endif
    vec4 mvPosition = modelViewMatrix * op;
    mvPosition.xyz += normalize(normalMatrix * on) * clamp(-mvPosition.z * .0045, .014, .12);
    gl_Position = projectionMatrix * mvPosition;`);
};

// ---------- a small builder that merges coloured primitives into one mesh ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3(), _c = new THREE.Color(), _v = new THREE.Vector3();
class Build {
  dye = null; low = false;             // dye: swaps some colours for others. low: fewer facets, for things that are never close
  p = []; n = []; c = []; i = [];
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    _n3.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3, fn = typeof color === 'function', dye = this.dye;
    if (!fn) _c.set(dye?.[color] ?? color);
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      if (fn) _c.set(color(_v.x, _v.y, _v.z));
      _v.fromBufferAttribute(N, k).applyMatrix3(_n3).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(_c.r, _c.g, _c.b);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k));
    else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  ball(rx, ry, rz, x, y, z, c, ax, ay, az) { return this.add(this.low ? new THREE.SphereGeometry(1, 9, 6) : new THREE.SphereGeometry(1, 20, 14), c, x, y, z, ax, ay, az, rx, ry, rz); }
  hiBall(rx, ry, rz, x, y, z, c, ax, ay, az) { return this.add(new THREE.SphereGeometry(1, this.low ? 20 : 40, this.low ? 14 : 28), c, x, y, z, ax, ay, az, rx, ry, rz); }
  cyl(rt, rb, h, x, y, z, c, ax, ay, az) { return this.add(new THREE.CylinderGeometry(rt, rb, h, 20), c, x, y, z, ax, ay, az); }
  rbox(w, h, d, x, y, z, c, r, ax, ay, az) { return this.box(w, h, d, r, x, y, z, c, ax, ay, az); }
  cap(r, l, x, y, z, c, ax, ay, az) { return this.add(new THREE.CapsuleGeometry(r, l, this.low ? 3 : 5, this.low ? 8 : 12), c, x, y, z, ax, ay, az); }
  cone(r, h, x, y, z, c, ax, ay, az) { return this.add(new THREE.ConeGeometry(r, h, 16), c, x, y, z, ax, ay, az); }
  torus(R, t, arc, x, y, z, c, ax, ay, az, sx, sy, sz) { return this.add(new THREE.TorusGeometry(R, t, this.low ? 5 : 8, this.low ? 20 : 40, arc), c, x, y, z, ax, ay, az, sx, sy, sz); }
  box(w, h, d, r, x, y, z, c, ax, ay, az) { return this.add(new RoundedBoxGeometry(w, h, d, this.low ? 1 : 3, r), c, x, y, z, ax, ay, az); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
  mesh() { return inked(this.geo()); }
}
export function inked(geo, mat = SOLID) {
  const m = new THREE.Mesh(geo, mat);
  m.add(new THREE.Mesh(geo, INK));
  return m;
}

// ---------- Ollie ----------
// He stands sideways on the board, so the body is turned and the head looks back over his
// shoulder at where he's going. His parts come from ollie.js.
// Suits for racing with friends, by seat: what replaces his cream, sand, orange, yellow and teal, and the white of his helmet.
const SUITS = [null, null,
  { [OL.SUIT]: 0x8fd2ff, [OL.SUIT_D]: 0x5fa8ec, [OL.ORANGE]: 0x2f7fe0, [OL.YEL]: 0xbfeaff, [OL.TEAL]: 0x2a5fc4, 0xfffaf0: 0x9ad8ff, 0xfff6e4: 0xcfeaff },
  { [OL.SUIT]: 0xffaccf, [OL.SUIT_D]: 0xf08ab8, [OL.ORANGE]: 0xf0508e, [OL.YEL]: 0xffd6e8, [OL.TEAL]: 0xb84a9a, 0xfffaf0: 0xffb6d4, 0xfff6e4: 0xffdcea },
  { [OL.SUIT]: 0xa6ea9e, [OL.SUIT_D]: 0x74cc78, [OL.ORANGE]: 0x35ab58, [OL.YEL]: 0xe4ffb8, [OL.TEAL]: 0x1f8a5c, 0xfffaf0: 0xaaf0a4, 0xfff6e4: 0xdcffd4 }];
export function buildOllie(seat = 1, low = false) {
  const Suit = class extends Build { dye = SUITS[seat]; low = low; };
  const root = new THREE.Group(), flip = new THREE.Group(), spin = new THREE.Group(), body = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
  root.add(flip); flip.add(spin); spin.add(body); body.add(torso); torso.add(head);
  root.scale.setScalar(1.75);

  const b = new Suit();                                             // the board: a stubby longboard with the rainbow down it
  b.add(new THREE.SphereGeometry(1, 28, 14), 0xfff6e4, 0, 0.05, 0, 0, 0, 0, 0.21, 0.045, 0.74);
  RAINBOW.forEach((c, i) => b.box(0.032, 0.016, 1.02 - Math.abs(i - 2.5) * 0.11, 0.007, (i - 2.5) * 0.034, 0.092, 0, c));
  b.cone(0.05, 0.14, 0, -0.03, 0.5, 0xff7fb8, Math.PI, 0, 0);
  spin.add(b.mesh());

  body.rotation.y = -Math.PI / 2;
  const legs = [-1, 1].map(s => { const l = new Suit(); ollieLeg(l, 0, 0, s * 0.3); const g = l.mesh(); g.position.set(s * 0.16, 0.085, 0); body.add(g); return g; });   // rooted at the feet, which stay on the board
  const t = new Suit(); ollieBody(t, 0.42); torso.add(t.mesh());
  // Arms in two pieces, pointing straight out from the shoulder, so the elbows can bend.
  const arms = [-1, 1].map(s => {
    const band = (b, x, c) => b.torus(0.046, 0.013, Math.PI * 2, s * x, 0, 0, c, 0, Math.PI / 2, 0);
    const u = new Suit(), f = new Suit(), arm = new THREE.Group(), fore = new THREE.Group();
    u.cap(0.05, 0.075, s * 0.055, 0, 0, OL.SUIT, 0, 0, Math.PI / 2); band(u, 0.05, OL.PINK); band(u, 0.077, OL.ORANGE);
    f.cap(0.047, 0.07, s * 0.045, 0, 0, OL.SUIT, 0, 0, Math.PI / 2); band(f, 0.035, OL.YEL); band(f, 0.062, OL.TEAL); f.ball(0.056, 0.054, 0.054, s * 0.118, 0, 0, OL.ORANGE).ball(0.02, 0.026, 0.02, s * 0.11, 0.048, -0.012, OL.ORANGE);
    fore.add(f.mesh()); fore.position.x = s * 0.115; arm.add(u.mesh(), fore); arm.position.set(s * 0.14, 0.5, 0); torso.add(arm); arm.fore = fore; return arm;
  });
  const h = new Suit(); ollieHead(h, 0); head.add(h.mesh()); head.position.y = 0.8;
  const tail = new THREE.Group(), tb = new Suit();                   // the daisy antenna, on its spring
  ollieAntenna(tb); tail.add(tb.mesh()); tail.position.set(0.2, 0.17, 0.12); head.add(tail);

  const skin = toon(); root.traverse(o => { if (o.material === SOLID) o.material = skin; });         // his own paint, so energy can light up the suit
  return { root, flip, spin, body, torso, head, legs, arms, tail, shine: k => skin.color.setScalar(k) };
}

// ---------- Ollie's poses ----------
// A pose is a flat list of numbers, so any two can be blended. For each arm (his right, which
// leads on the board, then his left): lift (up from the shoulder; -1.3 hangs at his side), swing
// (round to the front), reach (a hanging arm forward or back), bend (elbow, upwards) and fold
// (elbow, across the chest). Then the body: bow, twist, tip; the head: nod, turn, tilt; how far
// his weight has shifted along the board, and how deep the crouch is.
const P = (right, left, body, head, shift, crouch) => [...right, ...left, ...body, ...head, shift, crouch];
export const POSES = {
  ride: P([-0.35, 0.35, 0, 0.35, 0.2], [0.05, 0.1, 0, 0.85, 0.2], [-0.14, 0.12, 0.06], [0.04, 0, 0], -0.015, 0.25),
  toe: P([-0.85, 0.75, 0, 0.1, 0.1], [0.6, -0.35, 0, 0.35, 0], [-0.42, -0.35, 0.12], [0.18, 0, -0.1], -0.03, 0.7),       // carving towards his chest
  heel: P([-0.15, 1.0, 0, 0.25, 0.3], [-0.2, 0.9, 0, 0.45, 0.4], [0.16, 0.4, -0.05], [-0.1, 0, 0.1], 0.02, 0.75),        // sitting back into the other turn
  tuck: P([-0.95, 0.5, 0.35, 0, 1.1], [-0.95, 0.4, 0.3, 0, 1.2], [-0.42, 0.1, 0.14], [0.3, 0, 0], -0.035, 0.7),
  air: P([0.6, 0.3, 0, 0.35, 0], [0.75, 0.1, 0, 0.3, 0], [-0.12, 0, 0], [0.05, 0, 0], 0, 0.55),
  grab: P([0.85, 0.1, 0, 0.35, 0], [-1.25, 0.2, 0.25, -0.1, 0], [-0.3, 0.2, -0.15], [0.1, 0, 0.1], 0.02, 0.85),
  land: P([0.35, 0.5, 0, -0.3, 0], [0.4, 0.4, 0, -0.35, 0], [-0.4, 0, 0], [0.25, 0, 0], 0, 1),
  ready: P([-0.7, 0.5, 0, 0.5, 0.2], [-0.55, 0.3, 0, 0.6, 0.2], [-0.25, 0.1, 0.05], [0.1, 0, 0], 0, 0.5),
  wind: P([-1.0, 0, -1.1, 0.2, 0], [-1.0, 0, -1.2, 0.2, 0], [-0.55, 0.1, 0.1], [0.4, 0, 0], -0.02, 1),
  throwUp: P([1.2, 0.2, 0, 0.15, 0], [1.25, 0.2, 0, 0.15, 0], [0.12, 0, 0], [-0.2, 0, 0], 0, 0),
  soar: P([-0.75, -0.2, -0.75, 0.15, 0], [-0.7, -0.2, -0.75, 0.15, 0], [-0.3, 0, 0.05], [-0.05, 0, 0], -0.02, 0.35),
  grind: P([0.3, 0.05, 0, 0.5, 0.1], [0.05, 0.1, 0, 0.6, 0.1], [-0.2, 0, 0], [0.12, 0, 0], 0, 0.75),                          // arms out, knees bent, along a rail
  shrug: P([-0.55, 0.45, 0, 1.0, 0.1], [-0.55, 0.45, 0, 1.0, 0.1], [0.04, 0, 0.04], [0.06, 0, 0.16], 0.01, 0.15),
  hello: P([0.2, 0.2, 0, 0.95, 0], [-0.72, -0.1, 0, -1.45, 0.25], [0.03, 0.1, -0.09], [0.02, 0, 0.13], 0.025, 0.1)     // one hand up, the other on his hip
};
export function setPose(r, p) {
  r.arms.forEach((a, i) => { const s = i ? 1 : -1, o = i * 5; a.rotation.set(p[o + 2], s * p[o + 1], s * p[o]); a.fore.rotation.set(0, s * p[o + 4], s * p[o + 3]); });
  const shift = p[16], cr = p[17];
  r.torso.rotation.set(p[10], p[11], p[12]); r.torso.position.set(shift, -cr * 0.095, 0);
  r.head.rotation.set(p[13], p[14], p[15]);
  r.legs.forEach((l, i) => { l.scale.y = 1 - cr * 0.42; l.rotation.z = -shift * 4.5 + (i ? 1 : -1) * -cr * 0.16; });
}


// ---------- faces ----------
function face(b, z, k = 1, mood = 'happy', y = 0) {
  const I = 0x2a1636;
  for (const s of [-1, 1]) {
    if (mood === 'happy') b.ball(0.085 * k, 0.12 * k, 0.05 * k, s * 0.28 * k, y + 0.1 * k, z, I).ball(0.03 * k, 0.04 * k, 0.02 * k, s * 0.28 * k + 0.025 * k, y + 0.145 * k, z + 0.045 * k, 0xffffff);
    else b.torus(0.1 * k, 0.026 * k, Math.PI, s * 0.28 * k, y + 0.12 * k, z + 0.03 * k, I, 0, 0, Math.PI);
    b.ball(0.09 * k, 0.05 * k, 0.03 * k, s * 0.47 * k, y - 0.07 * k, z - 0.07 * k, 0xff8fb4);
  }
  if (mood === 'happy') b.torus(0.1 * k, 0.026 * k, Math.PI, 0, y - 0.03 * k, z + 0.035 * k, I, 0, 0, Math.PI);
  else b.ball(0.07 * k, 0.09 * k, 0.04 * k, 0, y - 0.12 * k, z + 0.02 * k, I);
  return b;
}

// ---------- planets: a unit ball each, scaled when placed ----------
const PLANETS = [
  b => {                                                            // a little cream moon with craters
    b.ball(1, 1, 1, 0, 0, 0, 0xffe9b8);
    for (const [x, y, r] of [[-0.55, 0.62, 0.2], [0.62, -0.5, 0.17], [0.3, 0.8, 0.13], [-0.55, -0.6, 0.14]]) {
      const z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y));
      b.ball(r, r, 0.05, x, y, z, 0xeec583, -Math.asin(y), Math.atan2(x, z), 0);
    }
  },
  b => {                                                            // a striped sherbet giant
    b.add(new THREE.SphereGeometry(1, 28, 28), (x, y) => [0xff8fb8, 0xffc2a0, 0xfff0d8][((Math.floor((y + 1) * 5.2) % 3) + 3) % 3]);
  },
  b => {                                                            // the big ringed one
    b.add(new THREE.SphereGeometry(1, 28, 24), (x, y) => y > 0.45 ? 0x9df0dc : y > -0.4 ? 0x4fcfc4 : 0x2fa6b4);
    b.torus(1.55, 0.17, Math.PI * 2, 0, 0, 0, 0xffd24a, Math.PI / 2 - 0.28, 0.2, 0, 1, 1, 0.3);
    b.torus(1.92, 0.08, Math.PI * 2, 0, 0, 0, 0xff9a5c, Math.PI / 2 - 0.28, 0.2, 0, 1, 1, 0.4);
  }
];
const REEF = [
  b => {                                                            // a pearl, with a soft pink sheen
    b.add(new THREE.SphereGeometry(1, 30, 24), (x, y, z) => { const s = x * 0.6 + y + Math.sin(z * 3 + x * 2) * 0.12; return s > 0.62 ? 0xffffff : s > -0.25 ? 0xfff0ee : 0xffcfd8; });
    b.ball(0.2, 0.12, 0.05, -0.45, 0.68, 0.6, 0xffffff, -0.75, -0.55, 0.5);
  },
  b => {                                                            // a puffer: round, spotted, small fins, stubby spikes
    b.add(new THREE.SphereGeometry(1, 28, 24), (x, y) => y > 0.12 + 0.05 * Math.sin(x * 9) ? 0xffa24d : 0xfff0d2);
    for (let i = 0; i < 13; i++) { const a = i * 2.4, y = 0.92 - i * 0.075, r = Math.sqrt(1 - y * y), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 0.45 && y < 0.8) continue; const g = new THREE.ConeGeometry(0.1, 0.34, 7); g.translate(0, 1.1, 0); g.applyQuaternion(_q.setFromUnitVectors(_p.set(0, 1, 0), _s.set(x, y, z))); b.add(g, 0xff7a3c); }
    for (const s of [-1, 1]) b.ball(0.3, 0.2, 0.07, s * 1.13, -0.08, 0.05, 0xff7a3c, 0, s * -0.35, s * 0.4).ball(0.15, 0.13, 0.04, s * 0.55, 0.62, 0.6, 0xff7a3c, -0.6, s * 0.7, 0);
  },
  b => {                                                            // the big one: a turtle, its shell a little world
    b.add(new THREE.SphereGeometry(1, 34, 26), (x, y, z) => { const a = Math.atan2(z, x) * 3 / Math.PI, k = Math.abs(((a % 1) + 1) % 1 - 0.5); return y < -0.3 ? 0xffe9b0 : y < -0.14 ? 0x2f9a78 : (k > 0.42 && y < 0.72) || Math.abs(y - 0.74) < 0.035 ? 0x2f9a78 : y > 0.74 ? 0xa8ec9a : 0x5fd09a; });
    for (const s of [-1, 1]) b.ball(0.62, 0.13, 0.3, s * 1.32, -0.34, 0.25, 0x7fe0b0, 0, s * 0.35, s * -0.28).ball(0.34, 0.1, 0.22, s * 0.85, -0.55, -0.72, 0x7fe0b0, 0, s * -0.7, s * -0.2);
    b.torus(1.02, 0.09, Math.PI * 2, 0, -0.22, 0, 0xffb07a, Math.PI / 2, 0, 0);
  }
];
const crack = (x, y, z, k = 1) => Math.abs(Math.sin(x * 3.1 * k + Math.sin(y * 4 + z * 2) * 1.2) * Math.sin(y * 3.4 * k + Math.sin(z * 3.7 + x * 2) * 1.3));
const IO = [
  b => {                                                            // an ice moon, criss-crossed with rusty lines
    b.add(new THREE.SphereGeometry(1, 44, 34), (x, y, z) => crack(x, y, z, 1.1) < 0.075 && (z < 0.72 || y > 0.55) ? 0xd98a6a : y > 0.3 ? 0xf6fdff : 0xcfeaff);
  },
  b => {                                                            // a pizza moon: golden, saucy round the edge, with toppings
    b.add(new THREE.SphereGeometry(1, 36, 28), (x, y, z) => { const k = y + Math.sin(x * 5 + z * 3) * 0.09; return k > 0.55 ? 0xfff0b0 : k > -0.42 ? 0xffd04a : 0xff9a3a; });
    for (const [x, y, r, c] of [[-0.62, 0.55, 0.2, 0xe4503a], [0.58, 0.62, 0.17, 0xe4503a], [0.72, -0.42, 0.19, 0xe4503a], [-0.66, -0.52, 0.16, 0xe4503a], [0.02, 0.86, 0.12, 0x7a3a4a], [0.1, -0.78, 0.15, 0x7a3a4a], [-0.3, 0.8, 0.08, 0xffffff], [0.86, 0.12, 0.1, 0xffffff]]) {
      const z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y)); b.ball(r, r, 0.05, x, y, z, c, -Math.asin(y), Math.atan2(x, z), 0);
    }
  },
  b => {                                                            // the big one: a little world with a volcano for a hat
    b.add(new THREE.SphereGeometry(1, 48, 38), (x, y, z) => { const k = crack(x, y, z); return k < 0.06 && (z < 0.75 || Math.abs(x) > 0.62) ? 0xffb52e : k < 0.11 && (z < 0.75 || Math.abs(x) > 0.62) ? 0xff6a2b : y > 0.2 ? 0x8a5470 : 0x6e4260; });
    b.add(volcano(20), (x, y) => y > 1.62 ? 0xffd04a : y > 1.42 ? 0xff7a2e : 0x9c627c, 0, 0.8, 0, 0, 0, 0, 0.5, 0.5, 0.5);
    for (const [x, y, z, r, c] of [[0, 1.8, 0, 0.2, 0xffe27a], [0.24, 2.02, 0.05, 0.16, 0xffb52e], [-0.18, 2.1, 0, 0.13, 0xff8a3d], [0.05, 2.3, 0, 0.1, 0xffe27a]]) b.ball(r, r, r, x, y, z, c);
  }
];
const FROST = [
  b => {                                                            // a snowball moon in earmuffs
    b.add(new THREE.SphereGeometry(1, 34, 26), (x, y, z) => { const s = y + x * 0.3 + Math.sin(x * 6 + z * 4) * 0.07; return s > 0.25 ? 0xffffff : s > -0.45 ? 0xe8f4ff : 0xbfd8f4; });
    b.torus(1.06, 0.075, Math.PI, 0, 0.02, 0, 0xff7fb8); for (const s of [-1, 1]) b.ball(0.2, 0.32, 0.32, s * 1.06, 0, 0, 0xff9ac4).ball(0.1, 0.2, 0.2, s * 1.2, 0, 0, 0xffc4dc);
  },
  b => {                                                            // a penguin: dark coat, white front, small beak and flippers
    b.add(new THREE.SphereGeometry(1, 44, 34), (x, y, z) => z > 0.1 && (Math.hypot(Math.abs(x) - 0.3, (y - 0.24) * 0.95) < 0.42 || Math.hypot(x * 0.95, (y + 0.36) * 0.95) < 0.66) ? 0xfdfaf2 : 0x33518f);
    b.cone(0.13, 0.34, 0, 0.02, 1.1, 0xffa23a, Math.PI / 2, 0, 0);
    for (const s of [-1, 1]) b.ball(0.13, 0.5, 0.28, s * 1.08, -0.12, 0, 0x2a4480, 0, 0, s * 0.5).ball(0.3, 0.12, 0.36, s * 0.4, -0.98, 0.3, 0xffa23a); b.cap(0.05, 0.2, 0.03, 1.1, 0, 0x33518f, 0, 0, -0.4).cap(0.05, 0.14, -0.07, 1.07, 0, 0x33518f, 0, 0, 0.5);
  },
  b => {                                                            // the big one: a polar bear world in a scarf
    b.add(new THREE.SphereGeometry(1, 36, 28), (x, y) => y > -0.5 + Math.sin(x * 7) * 0.05 ? 0xfffdf6 : 0xd3e6f8);
    for (const s of [-1, 1]) b.ball(0.27, 0.27, 0.16, s * 0.66, 0.84, 0.05, 0xfffdf6).ball(0.15, 0.15, 0.08, s * 0.68, 0.86, 0.19, 0xffb3cc).ball(0.32, 0.24, 0.34, s * 0.85, -0.68, 0.45, 0xfffdf6).ball(0.13, 0.08, 0.05, s * 0.92, -0.7, 0.79, 0xffb3cc);
    b.ball(0.33, 0.24, 0.2, 0, -0.02, 0.95, 0xffffff).ball(0.11, 0.08, 0.08, 0, 0.09, 1.13, 0x2a1636);
    b.add(new THREE.TorusGeometry(0.93, 0.13, 10, 48), (x, y, z) => Math.floor((Math.atan2(z, x) / Math.PI + 1) * 9) % 2 ? 0x45c8b8 : 0xfff1c9, 0, -0.47, 0, Math.PI / 2, 0, 0).box(0.26, 0.56, 0.1, 0.05, 0.42, -0.8, 0.86, 0x45c8b8, -0.4, 0.3, 0.12);
  }
];
const STEEL = 0xc9d2e6, DARK = 0x3a3450, HOT = 0xff3f6e;
const METAL = [
  b => {                                                            // a moon of steel plates, with a bolt through its ears
    b.add(new THREE.SphereGeometry(1, 40, 30), (x, y, z) => { const a = Math.atan2(z, x) * 4 / Math.PI, k = Math.abs(((a % 1) + 1) % 1 - 0.5); return (Math.abs(y - 0.55) < 0.028 || Math.abs(y + 0.5) < 0.028 || (k > 0.475 && Math.abs(y) < 0.96)) && (z < 0.6 || Math.abs(y) > 0.45) ? 0x7884a4 : y > 0.55 ? 0xeef3ff : y > -0.5 ? 0xc3cde4 : 0x98a4c4; });
    for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 10), 0x98a4c4, s * 1.1, 0.05, 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 6), HOT, s * 1.34, 0.05, 0, 0, 0, Math.PI / 2);
  },
  b => {                                                            // a punk: a tall mohawk and a studded headband
    b.add(new THREE.SphereGeometry(1, 34, 26), (x, y) => y > -0.3 + Math.sin(x * 6) * 0.05 ? 0x9b6bff : 0x7446d8);
    for (let i = 0; i < 8; i++) { const a = -0.72 + i * 0.32, l = 0.72 - Math.abs(i - 2.5) * 0.06, g = new THREE.ConeGeometry(0.17, l, 9); g.translate(0, 0.9 + l / 2, 0); b.add(g, (x, y, z) => Math.hypot(x, y, z) > 1.35 ? 0xffd24a : HOT, 0, 0, 0, -a, 0, 0); }
    b.torus(0.86, 0.085, Math.PI * 2, 0, 0.5, 0, 0x2a1636, Math.PI / 2, 0, 0); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.add(new THREE.ConeGeometry(0.06, 0.15, 6), 0xf2f6ff, Math.sin(a) * 0.98, 0.5, Math.cos(a) * 0.98, Math.PI / 2, a, 0, 1, 1, 1); }
  },
  b => {                                                            // the big one: a rocker with a great head of hair
    b.add(new THREE.SphereGeometry(1, 34, 26), (x, y) => y > -0.45 ? 0xff7f98 : 0xdf5a80);
    const strand = (a, r, top, l, w) => b.add(new THREE.CapsuleGeometry(w, l, 4, 9), (x, y) => y < top - l * 0.85 ? 0xffb52e : 0xffd86a, Math.sin(a) * r, top - l / 2, Math.cos(a) * r, Math.cos(a) * 0.14, 0, Math.sin(a) * -0.14);
    for (let i = 0; i < 17; i++) { const a = 1.0 + i * (Math.PI * 2 - 2) / 16; strand(a, 1.02, 0.55, 1.45 + (i % 3) * 0.2, 0.2); }
    b.add(new THREE.SphereGeometry(1.1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.33), 0xffd86a, 0, 0.02, -0.06); for (const [x, z] of [[-0.42, 0.88], [-0.1, 0.96], [0.24, 0.93], [0.52, 0.8]]) b.ball(0.19, 0.26, 0.1, x, 0.62, z * 0.95, 0xffd86a, -0.5, x * 0.8, x * 0.3);
    b.torus(1.045, 0.075, Math.PI * 2, 0, 0.44, 0, 0x2a1636, Math.PI / 2, 0, 0);
  }
];
// A volcano: wide feet, a pinched top and a hollow crater. About 1.7 tall.
function volcano(n = 18) {
  const g = new THREE.LatheGeometry([[1.75, 0], [1.3, 0.35], [0.92, 0.85], [0.66, 1.4], [0.6, 1.62], [0.5, 1.7], [0.4, 1.6], [0.28, 1.45], [0.01, 1.42]].map(p => new THREE.Vector2(...p)), n); return g;
}
const planetGeo = [PLANETS, REEF, IO, FROST, METAL].map(set => set.map(f => ['happy', 'sleepy'].map(mood => { const b = new Build(); f(b); face(b, 0.93, 1, mood, 0.12); return b.geo(); })));
const geoOf = kind => planetGeo[WORLDS.indexOf(W)][kind];
export function buildPlanet(kind) {
  const both = geoOf(kind), m = inked(both[0]);
  m.setReady = r => { const g = both[r ? 0 : 1]; m.geometry = g; m.children[0].geometry = g; m.material = r ? SOLID : DIM; };
  return m;
}

// ---------- small things, drawn as instances ----------
export const starGeo = (() => {                                      // a puffy star: a ball pulled out into five soft points
  const g = new THREE.SphereGeometry(1, 30, 8), P = g.attributes.position;
  g.rotateX(Math.PI / 2);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), a = Math.atan2(y, x) - Math.PI / 2, q = Math.abs(((a / (Math.PI * 2 / 5) % 1) + 1.5) % 1 - 0.5) * 2;
    const R = 0.36 + 0.34 * (1 - q) ** 1.15; P.setXYZ(i, x * R, y * R, P.getZ(i) * 0.24);
  }
  g.computeVertexNormals();
  return new Build().add(g, 0xffffff).geo();
})();
export const wispGeo = (() => {                                      // a wisp of energy: a bright drop with a curl
  const b = new Build();
  b.ball(0.42, 0.42, 0.42, 0, 0, 0, 0xffffff).ball(0.3, 0.32, 0.3, 0.06, 0.36, 0, 0xffffff).ball(0.17, 0.2, 0.17, 0.2, 0.66, 0, 0xffffff).ball(0.08, 0.1, 0.08, 0.36, 0.8, 0, 0xffffff);
  return face(b, 0.38, 0.55, 'happy', 0).geo();
})();
export const rockGeo = (() => {
  const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    _v.fromBufferAttribute(P, i).normalize();
    const k = 1 + 0.13 * Math.sin(_v.x * 5 + 1) * Math.sin(_v.y * 4) + 0.09 * Math.sin(_v.z * 7 + _v.x * 3);
    P.setXYZ(i, _v.x * k, _v.y * k, _v.z * k);
    g.attributes.normal.setXYZ(i, _v.x, _v.y, _v.z);
  }
  const b = new Build().add(g, (x, y) => y > 0.35 ? 0x9a86b8 : 0x75628f);
  for (const [x, y] of [[0.5, 0.4], [-0.5, -0.2], [0.1, -0.55], [-0.25, 0.65]]) { const z = Math.sqrt(1 - x * x - y * y); b.ball(0.2, 0.2, 0.06, x, y, z, 0x54436f, -Math.asin(y), Math.atan2(x, z), 0); }
  return b.geo();
})();
export const urchinGeo = (() => {                                    // the reef's answer to a rock: a drowsy urchin
  const b = new Build(), N = 34;
  b.ball(0.74, 0.74, 0.74, 0, 0, 0, 0x7a4a9e);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 0.62 && Math.abs(x) < 0.6 && y < 0.5 && y > -0.6) continue;
    const g = new THREE.ConeGeometry(0.12, 0.62, 6); g.translate(0, 0.92, 0); g.applyQuaternion(_q.setFromUnitVectors(_p.set(0, 1, 0), _s.set(x, y, z)));
    b.add(g, (px, py, pz) => Math.hypot(px, py, pz) > 1.02 ? 0xff9ac4 : 0x8f5cb8);
  }
  return face(b, 0.7, 0.8, 'sleepy', 0.02).geo();
})();
export const jellyGeo = (() => {                                     // a moon jelly you can bounce on; white parts take its colour
  const b = new Build();
  b.add(new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), (x, y) => y > 0.55 ? 0xffffff : 0xe9e2f2, 0, 0, 0, 0, 0, 0, 1.25, 0.95, 1.25);
  b.torus(1.2, 0.13, Math.PI * 2, 0, -0.14, 0, 0xffffff, Math.PI / 2, 0, 0);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.4; b.add(new THREE.CapsuleGeometry(0.1, 0.5, 2, 7), 0xd9cdea, Math.cos(a) * 0.72, -0.5, Math.sin(a) * 0.72, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); }
  return face(b, 1.13, 0.95, 'happy', 0.24).geo();
})();
export const lavaGeo = (() => {                                      // Io's rock: a lump of lava with a skin on it
  const b = new Build(), g = new THREE.IcosahedronGeometry(1, 4), Q = g.attributes.position;
  for (let i = 0; i < Q.count; i++) { _v.fromBufferAttribute(Q, i).normalize(); const k = 1 + 0.1 * Math.sin(_v.x * 5 + 1) * Math.sin(_v.y * 4) + 0.07 * Math.sin(_v.z * 6); g.attributes.normal.setXYZ(i, _v.x, _v.y, _v.z); Q.setXYZ(i, _v.x * k, _v.y * k, _v.z * k); }
  b.add(g, (x, y, z) => { const k = crack(x, y, z, 1.15); return k < 0.13 ? 0xffe27a : k < 0.25 ? 0xff7a2e : y > 0.3 ? 0x94607e : 0x74466a; });
  return b.geo();
})();
export const burrGeo = (() => {                                      // the ice's answer to a rock: a prickly ball of deep blue crystal
  const b = new Build(), N = 22; b.add(new THREE.IcosahedronGeometry(0.76, 1), (x, y) => y > 0.2 ? 0x4a6fd0 : 0x34509e);
  for (let i = 0; i < N; i++) { const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, l = i % 3 ? 0.62 : 0.82, g = new THREE.CylinderGeometry(0.015, 0.2, l, 5); g.translate(0, 0.6 + l / 2, 0); g.applyQuaternion(_q.setFromUnitVectors(_p.set(0, 1, 0), _s.set(Math.cos(a) * r, y, Math.sin(a) * r))); b.add(g, (px, py, pz) => Math.hypot(px, py, pz) > 0.98 ? 0xd8f6ff : 0x5f86e0); }
  return b.geo();
})();
export const maceGeo = (() => {                                      // heavy metal's rock: a steel ball all over spikes
  const b = new Build(), N = 18; b.add(new THREE.SphereGeometry(0.74, 22, 16), (x, y) => Math.abs(y) < 0.09 ? HOT : y > 0.2 ? 0x8a94b4 : 0x5d6684);
  for (let i = 0; i < N; i++) { const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, g = new THREE.ConeGeometry(0.19, 0.62, 7); g.translate(0, 0.96, 0); g.applyQuaternion(_q.setFromUnitVectors(_p.set(0, 1, 0), _s.set(Math.cos(a) * r, y, Math.sin(a) * r))); b.add(g, (px, py, pz) => Math.hypot(px, py, pz) > 0.9 ? 0xf2f6ff : 0xaab4d0); }
  return b.geo();
})();
export const stageGeo = [0, 1, 2].map(k => {                          // beside the steel: a stack of amps, a giant guitar, a tower of cogs and spikes
  const b = new Build(); b.low = true; const base = r => b.add(new THREE.SphereGeometry(1, 12, 8), (x, y) => y > -0.12 ? 0x7a7394 : y > -0.4 ? 0x4f4868 : 0x2e2840, 0, -0.35, 0, 0, 0, 0, r, 0.8, r);
  if (k === 0) {
    base(2.2);
    for (const [y, rz] of [[1.05, 0.02], [3.05, -0.03]]) { b.box(2.7, 1.9, 1.4, 0.14, 0, y, 0, 0x2e2840, 0, 0, rz).box(2.46, 1.66, 0.1, 0.05, 0, y, 0.7, 0x57506f, 0, 0, rz); for (const s of [-1, 1]) for (const v of [-1, 1]) { const x = s * 0.6, Y = y + v * 0.41; b.add(new THREE.TorusGeometry(0.33, 0.055, 6, 18), STEEL, x, Y, 0.78).add(new THREE.CylinderGeometry(0.31, 0.31, 0.08, 16), 0x1b1526, x, Y, 0.75, Math.PI / 2).ball(0.14, 0.14, 0.09, x, Y, 0.8, HOT); } }
    b.box(2.5, 0.72, 1.2, 0.12, 0, 4.4, 0, 0x2e2840).box(2.3, 0.34, 0.08, 0.04, 0, 4.4, 0.6, 0xffd24a); for (let i = 0; i < 5; i++) b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 8), 0x2a1636, -0.85 + i * 0.42, 4.4, 0.68, Math.PI / 2); b.torus(0.4, 0.06, Math.PI, 0, 4.76, 0, STEEL);
  } else if (k === 1) {
    base(1.9); const z = 0.12, B = (w, h, d, r, x, y, zz, c, rz = 0) => b.box(w, h, d, r, x, y, zz, c, 0, 0, rz);
    for (const s of [-1, 1]) B(0.95, 3, 0.42, 0.2, s * 0.78, 1.35, 0, HOT, s * 0.42).box(0.5, 2.3, 0.1, 0.05, s * 0.76, 1.42, 0.2, 0xb81f50, 0, 0, s * 0.42);
    B(1.15, 1.2, 0.44, 0.2, 0, 2.35, 0, HOT); B(0.36, 4.4, 0.24, 0.06, 0, 4.7, z, 0x6a4a3a); for (let i = 0; i < 9; i++) B(0.38, 0.05, 0.04, 0.02, 0, 3.3 + i * 0.4, z + 0.13, STEEL); for (const y of [1.95, 2.5]) B(0.62, 0.2, 0.1, 0.04, 0, y, 0.24, 0x1b1526);
    B(0.62, 1.3, 0.22, 0.08, 0.1, 7.3, z, 0x2e2840, -0.22); b.cone(0.3, 0.6, 0.3, 8.1, z, 0x2e2840, 0, 0, -0.22); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.ball(0.1, 0.1, 0.08, 0.1 + i * 0.09 + s * 0.42, 6.95 + i * 0.36, z, 0xffd24a); for (const s of [-1.5, -0.5, 0.5, 1.5]) b.add(new THREE.CylinderGeometry(0.014, 0.014, 5, 4), 0xf2f6ff, s * 0.075, 4.45, z + 0.17);
  } else {
    base(1.7); b.cyl(0.36, 0.5, 4.6, 0, 2.2, 0, 0x57506f);
    const cog = (y, R, n, c, a) => { b.add(new THREE.CylinderGeometry(R, R, 0.42, 20), c, 0, y, 0); for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2 + a; b.box(0.36, 0.4, 0.42, 0.06, Math.sin(q) * (R + 0.12), y, Math.cos(q) * (R + 0.12), c, 0, q, 0); } b.torus(R * 0.62, 0.07, Math.PI * 2, 0, y + 0.21, 0, HOT, Math.PI / 2); };
    cog(1.1, 1.25, 11, STEEL, 0); cog(2.5, 0.95, 9, 0x8a94b4, 0.3); cog(3.7, 0.66, 7, STEEL, 0.1); b.cone(0.42, 1.5, 0, 5.2, 0, 0xf2f6ff); for (let i = 0; i < 5; i++) { const q = i * 1.257; b.cone(0.13, 0.8, Math.sin(q) * 0.62, 4.5, Math.cos(q) * 0.62, 0xf2f6ff, Math.cos(q) * 0.8, 0, -Math.sin(q) * 0.8); }
  }
  return b.geo();
});
// A rail to grind on, built where it stands. at(x): the top of it, x metres along, as a point; ground(x): the river under it.
export function buildGrind(len, at, ground) {
  const b = new Build(), pts = [], R = 0.17, N = Math.ceil(len / 1.5);
  for (const [x, k] of [[-2.6, 0.12], [-1.5, 0.5], [-0.7, 0.86]]) pts.push(ground(x, new THREE.Vector3()).lerp(at(x, new THREE.Vector3()), k));      // its ends curl down to the river
  for (let i = 0; i <= N; i++) { const p = at(i / N * len, new THREE.Vector3()); p.y -= R; pts.push(p); }
  for (const [x, k] of [[0.7, 0.86], [1.5, 0.5], [2.6, 0.12]]) pts.push(ground(len + x, new THREE.Vector3()).lerp(at(len + x, new THREE.Vector3()), k));
  const z0 = pts[0].z; b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, R, 7), (x, y, z) => ((z0 - z) % 8 + 8) % 8 < 1.5 ? HOT : 0xf2f6ff);
  for (let x = 1.5, n = Math.max(1, Math.round((len - 3) / 7)), i = 0; i <= n; i++) { const g = ground(x + i * (len - 3) / n, new THREE.Vector3()), t = at(x + i * (len - 3) / n, new THREE.Vector3()), h = t.y - g.y - R; b.add(new THREE.CylinderGeometry(0.1, 0.15, h, 7), 0x8a94b4, g.x, g.y + h / 2, g.z).add(new THREE.CylinderGeometry(0.2, 0.42, 0.26, 8), 0x57506f, g.x, g.y + 0.1, g.z); }
  return b.mesh();
}
export const frostGeo = [0, 1, 2].map(k => {                          // beside the ice: crystal spires, a frozen arch, a snowman
  const b = new Build(), base = r => b.add(new THREE.SphereGeometry(1, 14, 9), (x, y) => y > -0.2 ? 0xffffff : y > -0.5 ? 0xa9d6ee : 0x5a7fbf, 0, -0.35, 0, 0, 0, 0, r, 0.75, r);
  if (k === 0) { base(1.9); for (const [x, z, h, rz, rx, c] of [[0, 0, 4.2, 0.04, 0, 0x8fdcf4], [0.7, 0.1, 2.9, -0.3, 0, 0xa9b8ff], [-0.66, 0.15, 3.2, 0.3, 0, 0x7fd0f0], [0.1, 0.7, 2, -0.1, 0.4, 0xc3b4ff], [0.3, -0.6, 2.5, -0.2, -0.32, 0x9ae6f0]]) b.add(new THREE.CylinderGeometry(0.03, 0.44, h * 0.35, 6), (px, y) => y > h * 0.8 ? 0xffffff : 0xdff8ff, x - Math.sin(rz) * h * 0.79, h * 0.79, z + Math.sin(rx) * h * 0.79, rx, 0, rz).add(new THREE.CylinderGeometry(0.44, 0.36, h * 0.65, 6), c, x - Math.sin(rz) * h * 0.3, h * 0.3, z + Math.sin(rx) * h * 0.3, rx, 0, rz); }
  else if (k === 1) { base(2.1); b.add(new THREE.TorusGeometry(1.35, 0.42, 7, 16, Math.PI), (x, y) => y > 1.45 ? 0xffffff : y > 0.8 ? 0xb5e8f8 : 0x86c4ea, 0, 0.1, 0); for (let i = 0; i < 5; i++) b.cone(0.11, 0.4 + (i % 2) * 0.25, -0.75 + i * 0.37, 1.2 - Math.abs(i - 2) * 0.16 - (i % 2) * 0.1, 0, 0xdff8ff, Math.PI, 0, 0); }
  else { base(1.5); b.ball(0.85, 0.8, 0.85, 0, 0.75, 0, 0xffffff).ball(0.62, 0.58, 0.62, 0, 1.85, 0, 0xffffff).ball(0.46, 0.44, 0.46, 0, 2.7, 0, 0xffffff).cone(0.09, 0.42, 0, 2.7, 0.6, 0xff8a3d, Math.PI / 2, 0, 0).torus(0.44, 0.13, Math.PI * 2, 0, 2.32, 0, 0xff7fb8, Math.PI / 2, 0, 0).cyl(0.33, 0.36, 0.42, 0, 3.28, 0, 0x5a4a9e).cyl(0.56, 0.56, 0.08, 0, 3.08, 0, 0x5a4a9e); for (const s of [-1, 1]) b.ball(0.055, 0.07, 0.04, s * 0.16, 2.82, 0.42, 0x2a1636).cap(0.05, 0.9, s * 0.95, 2.1, 0, 0x7a5236, 0, 0, s * -1); for (const y of [1.6, 1.95]) b.ball(0.07, 0.07, 0.05, 0, y, 0.6, 0x2a1636); }
  return b.geo();
});
export const ventGeo = (() => {                                      // a geyser asleep in the river, puffing a little
  const b = new Build(); b.add(volcano(22), (x, y) => y > 0.86 ? 0xfff6d8 : y > 0.7 ? 0xffd04a : y > 0.32 ? 0xc77a8a : 0xa85f7a, 0, -0.1, 0, 0, 0, 0, 1.05, 0.66, 1.05);
  return face(b, 1.12, 0.8, 'happy', 0.42).geo();
})();
export const plumeGeo = (() => {                                     // an eruption: arcs of lava thrown up and out, about 3 tall
  const b = new Build(), N = 8;
  const jet = (a, out, top, r, end) => {
    const p = []; for (let k = 0; k <= 7; k++) { const s = k / 7 * end; p.push(new THREE.Vector3(Math.cos(a) * out * s, top * 4 * s * (1 - s), Math.sin(a) * out * s)); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 9, r, 6), Q = g.attributes.position, L = p[7], n = g.attributes.normal;
    for (let k = 0; k < Q.count; k++) { const t = Math.floor(k / 7) / 9, w = 1.25 - t * 0.6; const nx = n.getX(k), ny = n.getY(k), nz = n.getZ(k); Q.setXYZ(k, Q.getX(k) + nx * r * (w - 1), Q.getY(k) + ny * r * (w - 1), Q.getZ(k) + nz * r * (w - 1)); }
    const tint = (x, y, z) => { const o = Math.hypot(x, z) / 1.7; return o < 0.22 ? 0xffffff : o < 0.55 ? 0xffd9b0 : 0xffa27a; };
    b.add(g, tint); b.add(new THREE.SphereGeometry(r * 1.35, 9, 7), tint, L.x, L.y, L.z);
  };
  for (let k = 0; k < N; k++) jet(k / N * Math.PI * 2 + (k % 2) * 0.2, k % 2 ? 1.75 : 2.3, k % 2 ? 2.9 : 2.1, k % 2 ? 0.17 : 0.15, k % 2 ? 0.8 : 0.86);
  b.cap(0.26, 1.7, 0, 1.0, 0, 0xffffff).ball(0.3, 0.42, 0.3, 0.05, 2.35, 0, 0xffffff).ball(0.16, 0.2, 0.16, -0.12, 2.95, 0.05, 0xffe2c0).ball(0.12, 0.13, 0.12, 0.5, 3.2, 0.1, 0xffc49a).ball(0.1, 0.1, 0.1, -0.7, 3.0, -0.2, 0xffc49a);
  return b.geo();
})();
const veilGeo = (() => { const g = new THREE.LatheGeometry([[0.3, 0], [0.24, 1.2], [0.5, 2.3], [1.2, 2.75], [2, 2.4], [2.6, 1.5], [2.85, 0.5]].map(p => new THREE.Vector2(...p)), 40); return g; })();      // the thin umbrella of gas over Io's tallest plumes
export const isleGeo = [0, 1, 2].map(k => {                           // islands beside the lava: a volcano, basalt columns, sulfur crystals
  const b = new Build(), base = r => b.add(new THREE.SphereGeometry(1, 14, 9), (x, y) => y > -0.12 ? 0xf2bf4c : y > -0.4 ? 0xb8623f : 0x5c3350, 0, -0.35, 0, 0, 0, 0, r, 0.8, r);
  if (k === 0) { base(2.05); b.add(volcano(20), (x, y, z) => { const a = Math.atan2(z, x), s = Math.sin(a * 3 + 0.6) + Math.sin(y * 5) * 0.16; return y > 1.5 ? 0xffe27a : y > 1.32 || s > 0.8 ? 0xff7a2e : s > 0.64 ? 0xc7402e : y > 0.75 ? 0x7d4a5e : 0x93566a; }); b.ball(0.4, 0.14, 0.4, 0, 1.5, 0, 0xfff0a0); }
  else if (k === 1) { base(1.7); for (const [x, z, h] of [[0, 0, 2.5], [0.62, 0.15, 1.9], [-0.6, 0.2, 1.6], [0.28, -0.58, 2.1], [-0.35, -0.55, 1.3], [0.3, 0.66, 1.1], [-0.35, 0.74, 0.75], [0.95, -0.42, 0.9], [-1.1, -0.2, 0.7]]) b.add(new THREE.CylinderGeometry(0.36, 0.38, h, 6), (px, y) => y > h - 0.06 ? 0xffd76a : y < 0.5 ? 0x4a2b45 : 0x6a4060, x, h / 2, z); }
  else { base(1.6); for (const [x, z, h, rz, rx, c] of [[0, 0, 2.1, 0.05, 0, 0xffe27a], [0.55, 0.1, 1.5, -0.4, 0, 0xffc93c], [-0.5, 0.15, 1.6, 0.42, 0, 0xffd04a], [0.1, 0.55, 1.1, -0.1, 0.45, 0xfff0a8], [0.25, -0.5, 1.4, -0.2, -0.4, 0xffb52e]]) b.add(new THREE.CylinderGeometry(0.02, 0.26, h, 5), (px, y) => y > h * 0.6 ? 0xfff6cf : c, x, h / 2 - 0.05, z, rx, 0, rz).add(new THREE.CylinderGeometry(0.26, 0.2, 0.2, 5), c, x * 0.95, 0.02, z * 0.95); b.ball(0.5, 0.22, 0.5, -0.95, 0.32, 0.55, 0xff7a2e).ball(0.32, 0.14, 0.32, -0.95, 0.48, 0.55, 0xffe27a); }
  return b.geo();
});
export const arrowGeo = (() => { const b = new Build(); for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(1.75, 0.04, 0.4), 0xffffff, s * 0.5, 0, 0.6, 0, s * -0.92, 0); return b.geo(); })();   // one chevron of a current
export const coralGeo = [0, 1, 2].map(k => {                          // a floating clump of reef, for beside the river
  const b = new Build(), cap = (r, l, x, y, z, c, ax, az) => b.add(new THREE.CapsuleGeometry(r, l, 2, 6), c, x, y, z, ax, 0, az), ball = (r, ry, x, y, z, c) => b.add(new THREE.SphereGeometry(1, r > 0.4 ? 12 : 7, r > 0.4 ? 8 : 5), c, x, y, z, 0, 0, 0, r, ry, r);
  ball(1.7, 0.75, 0, -0.35, 0, (x, y) => y > -0.1 ? 0xffe2b0 : 0x8a6aa8);
  if (k === 0) {                                                     // a branching bush with pale round tips
    const grow = (x, y, z, ax, az, l, r, n) => {
      _v.set(0, 1, 0).applyEuler(_e.set(ax, 0, az)); const X = x + _v.x * l, Y = y + _v.y * l, Z = z + _v.z * l;
      cap(r, l, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, 0xff7f7a, ax, az);
      if (!n) { ball(r * 1.5, r * 1.5, X, Y, Z, 0xffd9c8); return; }
      for (const [dx, dz] of [[0.45, 0.5], [-0.5, -0.45], [0.05, 0.02]]) grow(X, Y, Z, ax * 0.7 + dx, az * 0.7 + dz, l * (dx < 0.1 && dx > 0 ? 0.8 : 0.55), r * 0.8, n - 1);
    };
    for (let i = 0; i < 7; i++) grow(0, 0.1, 0, i % 2 ? 0.5 : -0.35, -1.15 + i * 0.38, 1.05 - Math.abs(i - 3) * 0.1, 0.12, 1); ball(0.5, 0.4, 0.95, 0.25, 0.7, 0x9b7bff);
  }
  else if (k === 1) { for (const [x, z, h, c] of [[-0.6, 0.1, 1.7, 0xffb04d], [0, -0.3, 2.4, 0xffc966], [0.55, 0.2, 1.3, 0xffb04d], [0.15, 0.65, 0.8, 0xffc966]]) { b.add(new THREE.CylinderGeometry(0.34, 0.24, h, 10), (px, y) => y > h - 0.1 ? 0xd9603c : c, x, h / 2, z); b.add(new THREE.TorusGeometry(0.3, 0.09, 6, 14), c, x, h, z, Math.PI / 2, 0, 0); } ball(0.45, 0.45, -1.1, 0.25, 0.6, 0xff8fb8); }
  else { for (let i = 0; i < 5; i++) { const a = -1 + i * 0.5; cap(0.12, 1.5 + Math.cos(a) * 0.9, Math.sin(a) * 0.95, 1.1 + Math.cos(a) * 0.5, 0, i % 2 ? 0xc78bff : 0xa86bf0, 0, -a * 0.55); } ball(0.62, 0.52, -0.95, 0.35, 0.55, 0x4fd6b8); ball(0.4, 0.36, 0.95, 0.25, 0.7, 0xff8a6a); }
  return b.geo();
});
function buildWhale() {                                              // a star whale, far off, minding its own business
  const b = new Build(), S = 0x5b8fd0;
  b.add(new THREE.SphereGeometry(1, 36, 26), (x, y) => y > -0.18 * 14 + Math.sin(x * 0.2) * 1.2 ? S : 0xe6f4f2, 0, 0, 0, 0, 0, 0, 30, 14, 14);
  b.add(new THREE.ConeGeometry(9, 34, 22), S, 32, 3, 0, 0, 0, -1.35, 1, 1, 0.8);
  for (const s of [-1, 1]) b.ball(9, 2, 5, 49, 8, s * 7, S, 0, s * 0.7, 0.35).ball(8, 1.6, 4, -6, -10, s * 13, S, s * 0.5, s * -0.5, 0.25).ball(1.1, 1.5, 0.8, -20, -0.5, s * 10.6, 0x24123a).ball(0.4, 0.5, 0.3, -20.5, 0.3, s * 11.3, 0xffffff).ball(2.2, 1.2, 0.5, -17.5, -4, s * 11.3, 0xff9ab8, 0, s * -0.3, 0);
  for (let i = 0; i < 9; i++) { const a = i * 2.4; b.ball(0.9, 0.9, 0.6, -8 + i * 3.4, 6 + Math.sin(a) * 3, 11.2 - i * 0.2, 0xfff0b8); }
  const m = new THREE.Mesh(b.geo(), new THREE.MeshToonMaterial({ gradientMap: RAMP, vertexColors: true, fog: false, color: 0xc4e4ec }));
  return m;
}
export const RAMP_LEN = 7, RAMP_H = 1.9, RAMP_W = 2.7;
export const rampLift = t => RAMP_H * t ** 1.6;
export const rampGeo = WORLDS.map(w => {                                      // a curl of the wave to launch from; its origin is where it begins
  const b = new Build(), g = new THREE.BoxGeometry(RAMP_W * 2, 1, RAMP_LEN, 1, 1, 12), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const t = 0.5 - P.getZ(i) / RAMP_LEN; P.setXYZ(i, P.getX(i), P.getY(i) > 0 ? rampLift(t) + 0.04 : -0.9, -t * RAMP_LEN); }
  g.computeVertexNormals();
  b.add(g, w.ramp);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const t = 0.3 + k * 0.24;
    b.box(1.5, 0.08, 0.36, 0.04, s * 0.6, rampLift(t) + 0.1, -t * RAMP_LEN, [0xffc93c, 0xff8a3d, 0xff7fb8][k], Math.atan(RAMP_H * 1.6 * t ** 0.6 / RAMP_LEN), s * -0.5, 0);
  }
  return b.geo();
});

// ---------- the sleepy black hole ----------
export function buildHole() {
  const g = new THREE.Group(), b = new Build();
  b.ball(4.6, 4.6, 4.6, 0, 0, 0, 0x2a1748);
  const I = 0xffd9f0;
  for (const s of [-1, 1]) b.torus(0.62, 0.13, Math.PI, s * 1.5, 0.9, -4.25, I, 0, 0, Math.PI).ball(0.55, 0.3, 0.12, s * 2.4, -0.2, -3.85, 0xff6fa8);
  b.ball(0.55, 0.72, 0.2, 0, -0.75, -4.5, 0xff8fc0);
  if (W.reef) {                                                      // dressed for the water: goggles pushed up, snorkel, swim ring
    for (const s of [-1, 1]) b.torus(1.05, 0.26, Math.PI * 2, s * 1.2, 3.1, -3.35, 0xff7f6a, -0.75, 0, 0).ball(0.95, 0.95, 0.25, s * 1.2, 3.1, -3.3, 0x9ff0ff, -0.75, 0, 0);
    b.cap(0.36, 4.2, 4.7, 3.2, -0.6, 0xffd24a).torus(1.1, 0.36, Math.PI / 2, 3.6, 0.9, -0.6, 0xffd24a, 0, 0, -Math.PI / 2).ball(0.5, 0.42, 0.5, 4.7, 5.7, -0.6, 0xff7f6a);
  } else if (W.io) {                                                 // off to toast a marshmallow, in a hard hat with a lamp
    b.add(new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0xffd24a, 0, 2.6, 0.2, -0.12, 0, 0, 4.1, 3.4, 4.1).cyl(4.9, 4.9, 0.4, 0, 2.6, 0.1, 0xffb52e, -0.12, 0, 0).box(0.9, 0.7, 7, 0.3, 0, 5.2, 0.2, 0xffb52e, -0.12, 0, 0);
    b.cyl(0.95, 0.95, 0.7, 0, 4.1, -3.8, 0x6a4060, Math.PI / 2 - 0.2, 0, 0).ball(0.75, 0.75, 0.3, 0, 4.15, -4.15, 0xfffbe0);
    b.cap(0.16, 6.4, 5.6, 2.2, -2.4, 0x9c6a4a, -0.35, 0, -0.35).add(new THREE.CapsuleGeometry(0.85, 0.8, 6, 16), (x, y) => y > 6.1 ? 0xd98a4a : 0xfff6ea, 6.85, 5.6, -3.6, -0.35, 0, -0.35).ball(0.9, 0.9, 0.9, 4.6, -0.6, -1.6, 0x2a1748);
  } else if (W.ice) {                                                // wrapped up warm, with a mug of cocoa
    b.torus(4.75, 0.3, Math.PI, 0, 0.4, 0.2, 0xfff1c9); for (const s of [-1, 1]) b.ball(0.9, 1.6, 1.6, s * 4.75, 0.3, 0.1, 0xff7fb8).ball(0.5, 1.1, 1.1, s * 5.35, 0.3, 0.1, 0xffb3d1);
    b.add(new THREE.TorusGeometry(3.95, 0.85, 12, 60), (x, y, z) => Math.floor((Math.atan2(z, x) / Math.PI + 1) * 8) % 2 ? 0x45c8b8 : 0xfff1c9, 0, -2.9, 0, Math.PI / 2, 0, 0).box(1.5, 3.4, 0.5, 0.2, 2, -4.6, -3.5, 0x45c8b8, 0.15, 0, 0.12).box(1.5, 0.5, 0.52, 0.15, 2.12, -5.6, -3.65, 0xfff1c9, 0.15, 0, 0.12);
    b.cyl(1.1, 0.9, 1.9, -5.2, -1.2, -2.4, 0xff8a3d).cyl(0.92, 0.92, 0.12, -5.2, -0.24, -2.4, 0x7a4632).torus(0.55, 0.17, Math.PI * 2, -6.4, -1.2, -2.4, 0xff8a3d).box(0.5, 0.35, 0.5, 0.1, -5.4, -0.1, -2.6, 0xffffff, 0.2, 0.4, 0).box(0.45, 0.35, 0.45, 0.1, -4.8, -0.1, -2.2, 0xffffff, 0, 0.9, 0.2);
  } else if (W.metal) {                                              // come for the show: a mohawk, a studded collar and a pair of drumsticks
    for (let i = 0; i < 9; i++) { const a = -0.75 + i * 0.3, l = 3 - Math.abs(i - 3) * 0.22, c = new THREE.ConeGeometry(0.85, l, 10); c.translate(0, 4.1 + l / 2, 0); b.add(c, (x, y, z) => Math.hypot(x, y, z) > 6 ? 0xffd24a : HOT, 0, 0, 0, a, 0, 0); }
    b.torus(3.9, 0.62, Math.PI * 2, 0, -2.9, 0, 0x4a4362, Math.PI / 2, 0, 0); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; b.add(new THREE.ConeGeometry(0.36, 1.2, 8), 0xf2f6ff, Math.sin(a) * 4.8, -2.9, Math.cos(a) * 4.8, Math.PI / 2, a, 0); }
    for (const s of [-1, 1]) b.cap(0.2, 4.4, s * 5.3, 0.6, -1.8, 0xffd9a0, -0.5, 0, s * 0.35).ball(0.34, 0.48, 0.34, s * 4.4, 2.9, -3, 0xffd9a0, -0.5, 0, s * 0.35).ball(0.85, 0.85, 0.85, s * 5.6, -0.7, -1.2, 0x2a1748);
  } else b.cone(2.3, 4.2, 1.2, 5.6, 0.6, 0x5aa9ff, 0.1, 0, -0.45).torus(2.05, 0.42, Math.PI * 2, 0.25, 3.95, 0.35, 0xfff4e6, Math.PI / 2, 0.25, 0).ball(0.7, 0.7, 0.7, 2.2, 7.4, 0.8, 0xfff4e6);
  g.add(b.mesh());
  const ring = new Build();
  if (W.reef) ring.add(new THREE.TorusGeometry(4.7, 1.15, 14, 60), (x, y, z) => Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6) % 2 ? 0xfff4e6 : 0xff7f6a, 0, -2.7, 0, Math.PI / 2, 0, 0);
  else if (W.io) for (const [R, th, a, c] of [[6.3, 0.62, 0xffd04a, 0xff6a2b], [7.6, 0.4, 0x6a4060, 0xff6a2b]]) ring.add(new THREE.TorusGeometry(R, th, 10, 60), (x, y, z) => Math.sin(Math.atan2(z, x) * 9 + R) > 0.2 ? a : c, 0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.6);
  else if (W.ice) for (const [R, th, a, c] of [[6.9, 0.5, 0xdff8ff, 0x8fdcf4], [8.1, 0.32, 0xb7a4ff, 0xffffff]]) ring.add(new THREE.TorusGeometry(R, th, 6, 40), (x, y, z) => Math.sin(Math.atan2(z, x) * 11 + R) > 0 ? a : c, 0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.6);
  else if (W.metal) for (const [R, th, a, c] of [[6.4, 0.5, STEEL, HOT], [7.8, 0.36, 0x57506f, STEEL]]) ring.add(new THREE.TorusGeometry(R, th, 8, 60), (x, y, z) => Math.sin(Math.atan2(z, x) * 12 + R) > 0 ? a : c, 0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.6);
  else [[6.2, 0.55, 0xff8a3d], [7.4, 0.42, 0xff5fa2], [8.4, 0.26, 0x9b6bff]].forEach(([R, t, c]) => ring.torus(R, t, Math.PI * 1.75, 0, 0, 0, c, Math.PI / 2, 0, R, 1, 1, 0.5));
  g.ring = ring.mesh(); g.ring.rotation.x = 0.22; g.add(g.ring);
  return g;
}

// ---------- the starlight river ----------
export function buildSlope() {
  const g = new THREE.Group(), STEP = 1.5, rows = Math.round((LEN - START) / STEP), US = W.pipe ? [...Array(33)].map((_, i) => { const L = (i / 16 - 1) * pipeSpan(); return [Math.sign(L) * surfU(Math.abs(L)), L]; }) : [...Array(19)].map((_, i) => [(i / 18 * 2 - 1) * HALF, (i / 18 * 2 - 1) * HALF]), cols = US.length - 1, EDGE = US[cols][1];
  const pos = [], uv = [], idx = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const d = START + r * STEP, [u, L] = US[c];
    place(_v, u, d); pos.push(_v.x, _v.y, _v.z); uv.push(L, d);
    if (r < rows && c < cols) { const a = r * (cols + 1) + c, e = a + cols + 1; idx.push(a, a + 1, e, a + 1, e + 1, e); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const R = W.river, v3 = a => ({ value: new THREE.Vector3(...a) });
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { t: { value: 0 }, fog: { value: new THREE.Color(W.fog) }, glow: { value: 0 }, ca: v3(R.a), cb: v3(R.b), ce: v3(R.edge), cl: v3(R.line), cw: v3(R.swell), web: { value: R.web }, hot: { value: R.hot || 0 }, ice: { value: R.ice || 0 }, metal: { value: R.metal || 0 } },
    vertexShader: 'varying vec2 q;varying float z;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: `
      uniform float t,glow,web,hot,ice,metal;uniform vec3 fog,ca,cb,ce,cl,cw;varying vec2 q;varying float z;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      void main(){
        float e=abs(q.x)/${EDGE.toFixed(2)};
        vec3 c=mix(ca,cb,smoothstep(-.4,.9,sin(q.y*.045)));
        c=mix(c,ce,smoothstep(.45+web*.17,1.,e)*.75);
        // slow swells, drawn as flat bands like painted water
        float w=sin(q.y*.55+sin(q.x*.5+q.y*.07)*1.6+t*1.2);
        c+=cw*smoothstep(.55,.62,w);
        float f=sin(q.y*.23+q.x*.35+sin(q.y*.4)*.9-t*.8);
        float fade=1.-smoothstep(50.,130.,z);
        c=mix(c,cl,smoothstep(.975,.985,f)*.55*fade*(1.-web*.6)*(1.-metal));
        // light dancing on the shallows
        if(web>0.){vec2 p=q*vec2(.8,.5);float b=sin(p.x+sin(p.y*1.3+t*.6)*1.2)+sin(p.y*1.1+sin(p.x*1.4-t*.5)*1.3);c+=cl*(1.-smoothstep(.05,.16,abs(b)))*.2*fade;}
        // lava: dark plates drifting on something much brighter
        if(hot>0.){vec2 p=vec2(q.x*.5,q.y*.3-t*.35);float a=sin(p.x*1.7+sin(p.y*1.25)*1.5+p.y*.2),b=sin(p.y*1.75+sin(p.x*1.9+1.)*1.4),m=min(abs(a),abs(b));float far=1.-smoothstep(60.,170.,z),pu=.85+.15*sin(t*1.7+q.y*.15);
          c=mix(c,vec3(.34,.035,.025),smoothstep(.24,.12,m)*.8*far);c=mix(c,cl*pu,smoothstep(.115,.08,m)*far);c=mix(c,vec3(1.,.62,.13),smoothstep(.045,.02,m)*far*.9);}
        // ice: big clear plates, frost climbing the walls, and long rusty cracks with a pale edge
        if(ice>0.){vec2 p=vec2(q.x*.15,q.y*.085);float a=sin(p.x*2.1+sin(p.y*1.7)*1.6+p.y*.8),b=sin(p.y*1.9+sin(p.x*1.7+1.)*1.8),m=min(abs(a),abs(b)*1.2),far=1.-smoothstep(70.,190.,z);
          c*=1.+.13*sign(a)*sign(b);float fr=sin(q.x*.9+sin(q.y*.3)*2.)*.5+sin(q.y*.5+q.x*.3)*.5;c=mix(c,vec3(.66,.93,1.),smoothstep(.0,.06,e-.56-fr*.07)*.6);
          c=mix(c,vec3(.8,.95,1.),smoothstep(.085,.06,m)*.6*far);c=mix(c,vec3(.42,.13,.13),smoothstep(.036,.022,m)*.85*far);
          c+=vec3(.16,.2,.22)*smoothstep(.93,.95,sin(q.x*.42+q.y*.2+sin(q.y*.05)*3.))*far;c*=1.-.1*smoothstep(.44,.75,e)+.2*smoothstep(.86,1.,e);}
        // steel: riveted plates laid like bricks, a tread stamped into some, light sliding over them, and hot seams
        if(metal>0.){vec2 p=vec2(q.x/4.,q.y/8.);float row=floor(p.y);p.x+=.5*mod(row,2.);vec2 id=floor(p),f2=fract(p),m2=min(f2,1.-f2)*vec2(4.,8.);float m=min(m2.x,m2.y),far=1.-smoothstep(60.,170.,z),r2=h(id);
          c*=.72+.62*r2;vec2 a=vec2(q.x+q.y,q.x-q.y)*1.1,w2=abs(fract(a)-.5);float alt=mod(floor(a.x)+floor(a.y),2.);
          c+=vec3(.07,.075,.1)*step(.55,r2)*smoothstep(.0,.05,.4-mix(length(w2*vec2(1.,3.4)),length(w2*vec2(3.4,1.)),alt))*(1.-smoothstep(18.,55.,z));
          float sh=sin(q.x*.33+q.y*.11-t*.5+r2*1.1);c+=vec3(.20,.22,.30)*smoothstep(.72,1.,sh)*(.4+.6*far);
          c+=vec3(.42,.45,.55)*smoothstep(.19,.13,length(m2-.62))*(1.-smoothstep(30.,80.,z));
          c=mix(c,vec3(.02,.015,.03),smoothstep(.22,.13,m)*.75*far);c=mix(c,cl*(.55+.22*sin(t*2.2+q.y*.12)+glow*.5),smoothstep(.075,.03,m)*far*.85);}
        // stars caught in the current
        vec2 g=q*vec2(.9,.55),i=floor(g),o=fract(g)-.5;float r=h(i);
        vec2 k=(vec2(h(i+7.),h(i+13.))-.5)*.7;
        c+=vec3(1.,.95,.8)*step(.72,r)*smoothstep(.09,.05,length((o-k)*vec2(1.,1.6)))*(1.-.7*metal)*(.45+.4*sin(t*2.+r*60.))*fade;
        c=mix(c,fog,smoothstep(70.,250.,z));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  g.add(new THREE.Mesh(geo, mat));
  // A rounded rainbow rail down each side.
  for (const s of [-1, 1]) {
    const p = [], n = [], c = [], ix = [], K = 8, col = new THREE.Color();
    for (let r = 0; r <= rows; r++) {
      const d = START + r * STEP; place(_v, s * HALF, d);
      col.set(W.rail[((Math.floor(r / 4) % 6) + 6) % 6]);
      for (let k = 0; k < K; k++) {
        const a = k / K * Math.PI * 2; n.push(Math.cos(a), Math.sin(a), 0);
        p.push(_v.x + Math.cos(a) * 0.36, _v.y + Math.sin(a) * 0.36, _v.z); c.push(col.r, col.g, col.b);
        if (r < rows) { const q = r * K + k, w = r * K + (k + 1) % K; ix.push(q, q + K, w, w, q + K, w + K); }
      }
    }
    const e = new THREE.BufferGeometry();
    e.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); e.setIndex(ix);
    const m = inked(e); g.add(m);
  }
  g.mat = mat;
  return g;
}

export const shockGeo = new THREE.TorusGeometry(1, 0.035, 8, 64);
export function buildRing(R = 7, tube = 0.5) {
  const g = new THREE.TorusGeometry(R, tube, 10, 60);
  return new Build().add(g, (x, y) => RAINBOW[Math.floor((Math.atan2(y, x) / Math.PI + 1) * 6) % 6]).geo();
}

// ---------- painted textures ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const glowTex = canvasTex(128, 128, (x) => {
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
});
export const galaxyTex = WORLDS.map(w => canvasTex(512, 512, (x) => {            // the galaxy each river leads to
  x.translate(256, 256); x.globalCompositeOperation = 'lighter';
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 250); g.addColorStop(0, w.next.core[0]); g.addColorStop(0.14, w.next.core[1]); g.addColorStop(0.5, w.next.core[2]); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(-256, -256, 512, 512);
  const cols = w.next.dots;
  for (let i = 0; i < 900; i++) {
    const a = Math.sqrt(Math.random()) * 5.4, r = 22 + a * 39, th = a + (i % 2) * Math.PI + (Math.random() - 0.5) * 0.75;
    x.globalAlpha = 0.25 + Math.random() * 0.6; x.fillStyle = cols[i % 4]; x.beginPath(); x.arc(Math.cos(th) * r, Math.sin(th) * r, 1 + Math.random() * 3.6 * (1 - a / 7), 0, 7); x.fill();
  }
}));
export const bubbleTex = canvasTex(64, 64, x => { x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,255,255,.16)'; x.fill(); x.lineWidth = 6; x.lineCap = 'round'; x.strokeStyle = '#fff'; x.beginPath(); x.arc(32, 32, 16, 3.5, 4.6); x.stroke(); });
export const beamTex = canvasTex(64, 128, (x, w, h) => { for (let X = 0; X < w; X++) { const e = Math.sin((X + 0.5) / w * Math.PI) ** 1.6, g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,120,40,0)'); g.addColorStop(0.6, `rgba(255,150,60,${0.4 * e})`); g.addColorStop(1, `rgba(255,225,140,${0.95 * e})`); x.fillStyle = g; x.fillRect(X, 0, 1, h); } });
// The ground of a moon, a great ball that rolls away under you.
function rolling(map) {
  const mat = new THREE.ShaderMaterial({ depthWrite: false, uniforms: { map: { value: map }, haze: { value: new THREE.Color(W.fog) } }, vertexShader: 'varying vec2 q;varying float k;void main(){q=uv;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);k=abs(dot(n,normalize(p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D map;uniform vec3 haze;varying vec2 q;varying float k;void main(){vec3 c=texture2D(map,q).rgb;c=mix(haze,c*.82,smoothstep(.0,.24,k)*.85);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' });
  const m = new THREE.Mesh(new THREE.SphereGeometry(700, 96, 64).rotateZ(Math.PI / 2), mat); m.position.y = -709; m.renderOrder = -8; m.frustumCulled = false; return m;
}
export function buildSky() {
  const tex = canvasTex(2048, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    W.sky.forEach(([a, c]) => g.addColorStop(a, c));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const blob = (cx, cy, r, c, a) => { for (const o of [-w, 0, w]) { const b = x.createRadialGradient(cx + o, cy, 0, cx + o, cy, r); b.addColorStop(0, c); b.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a; x.fillStyle = b; x.fillRect(cx + o - r, cy - r, r * 2, r * 2); } };
    const C = W.clouds;
    for (let i = 0; i < 46; i++) { const u = Math.random(); blob(u * w, h * (0.44 + 0.12 * Math.sin(u * 6.28 * 2) + (Math.random() - 0.5) * 0.2), 60 + Math.random() * 190, C[i % 5], 0.1 + Math.random() * 0.17); }
  });
  const sky = new THREE.Group();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })));
  sky.children[0].renderOrder = -10;
  for (const [n, size, o] of [[900, 1.6, 0.75], [160, 3.2, 1]]) {                // crisp little stars
    const p = []; for (let i = 0; i < n; i++) { _v.randomDirection(); if (W.io || W.ice || W.metal) _v.y = Math.abs(_v.y); _v.multiplyScalar(850); p.push(_v.x, _v.y, _v.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    sky.add(new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, color: 0xfff1d6, size: 2.2 * size * Math.min(devicePixelRatio, 2), sizeAttenuation: false, transparent: true, opacity: o, fog: false, depthWrite: false })));
  }
  if (W.io) {                                                       // the moon itself, rolling away under you, and the giant it circles
    const map = canvasTex(2048, 1024, (x, w, h) => {
      x.fillStyle = '#d98a3a'; x.fillRect(0, 0, w, h);
      const spot = (cx, cy, r, c, a, sq = 1) => { for (const o of [-w, 0, w]) { x.globalAlpha = a; x.fillStyle = c; x.beginPath(); for (let k = 0; k <= 22; k++) { const t = k / 22 * Math.PI * 2, q = r * (1 + 0.16 * Math.sin(t * 3 + cx) + 0.09 * Math.sin(t * 5 + cy)); x.lineTo(cx + o + Math.cos(t) * q, cy + Math.sin(t) * q * sq); } x.fill(); } };
      for (let i = 0; i < 150; i++) spot(Math.random() * w, Math.random() * h, 20 + Math.random() * 90, ['#f0b94e', '#c9702f', '#f6d98a', '#b8552f', '#e8a23f'][i % 5], 0.5);
      for (let i = 0; i < 46; i++) { const X = Math.random() * w, Y = Math.random() * h, r = 7 + Math.random() * 20; spot(X, Y, r * 1.9, '#a8402c', 0.55); spot(X, Y, r, '#4a2135', 1); spot(X, Y, r * 0.5, '#ff8a2e', 1); spot(X, Y, r * 0.24, '#ffe27a', 1); }
      x.globalAlpha = 1;
    });
    map.wrapS = THREE.RepeatWrapping; map.anisotropy = 4;
    sky.ground = new THREE.Group(); sky.ground.add(sky.land = rolling(map)); sky.add(sky.ground);
    const jup = canvasTex(1024, 512, (x, w, h) => {
      const C = ['#b98a74', '#e9cfa6', '#c98a5e', '#fff0d2', '#d9a070', '#f3dcb4', '#a8624a', '#f7e6c4', '#cf9468', '#ead0a4', '#b07a66'];
      C.forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let X = 0; X <= w; X += 8) x.lineTo(X, h * i / C.length + Math.sin(X / w * Math.PI * 2 * (3 + i % 4) + i * 2) * 7 + Math.sin(X / w * Math.PI * 2 * (9 + i) + i) * 3); x.lineTo(w, h); x.fill(); });
      const oval = (X, Y, a, b, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, a, b, 0, 0, 7); x.fill(); };
      oval(300, 322, 66, 36, '#f7e6c4'); oval(300, 322, 54, 28, '#d9603f'); oval(300, 322, 32, 15, '#f08a5a'); for (let i = 0; i < 12; i++) oval((i * 173) % w, 90 + (i * 61) % 330, 13, 6, '#fff3da');
    });
    sky.jove = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshToonMaterial({ gradientMap: RAMP, map: jup, fog: false })); sky.jove.scale.setScalar(150); sky.jove.position.set(-235, 92, -640); sky.jove.rotation.set(0.15, 0, 0.22); sky.add(sky.jove);
    const mat = new THREE.MeshToonMaterial({ gradientMap: RAMP, vertexColors: true, fog: false, color: 0xd9a8a0 }); sky.peaks = [];
    for (const [x, z, s, c] of [[190, -600, 44, 0xffd9a0], [-90, -680, 30, 0xffc08a], [420, -520, 60, 0xd8ccff], [-430, -500, 52, 0xffb07a], [40, 640, 60, 0xffc08a]]) {
      const cone = new Build().add(volcano(26), (px, py, pz) => { const s = Math.sin(Math.atan2(pz, px) * 3 + 0.6) + Math.sin(py * 5) * 0.16; return py > 1.45 ? 0xffd04a : s > 0.8 && py > 0.25 ? 0xff7a2e : py < 0.3 ? 0xa8553a : 0x7d4a5e; }).geo();
      const m = new THREE.Mesh(cone, mat), e = new THREE.Mesh(plumeGeo, new THREE.MeshToonMaterial({ gradientMap: RAMP, vertexColors: true, fog: false, color: c })), y = -Math.hypot(x, z) * 0.172;
      e.add(new THREE.Mesh(veilGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })));
      m.position.set(x, y, z); m.scale.setScalar(s); e.position.set(x, y + s * 1.5, z); e.size = s * 0.95; e.scale.setScalar(e.size); sky.ground.add(m, e); sky.peaks.push(e);
    }
  }
  if (W.metal) {                                                    // a world of steel plate below, amps and guitars on its horizon, stage lights and slow lightning
    const map = canvasTex(2048, 1024, (x, w, h) => {
      x.fillStyle = '#4a4460'; x.fillRect(0, 0, w, h);
      for (let j = 0; j < 32; j++) for (let i = -1; i < 24; i++) { const X = i * w / 24 + (j % 2) * w / 48, Y = j * h / 32, W2 = w / 24, H = h / 32; x.fillStyle = ['#5a5474', '#4c4664', '#6a6484', '#413a58', '#574a6a'][Math.floor(Math.random() * 5)]; x.fillRect(X, Y, W2, H); x.strokeStyle = Math.random() < 0.3 ? '#ff3f6e' : '#241c36'; x.lineWidth = 3; x.strokeRect(X + 1, Y + 1, W2 - 2, H - 2); x.fillStyle = '#a8b0cc'; for (const [a, b] of [[7, 7], [W2 - 7, 7], [7, H - 7], [W2 - 7, H - 7]]) { x.beginPath(); x.arc(X + a, Y + b, 2.4, 0, 7); x.fill(); } }
      for (let i = 0; i < 40; i++) { const X = Math.random() * w, Y = Math.random() * h, r = 14 + Math.random() * 26; x.strokeStyle = '#8a94b4'; x.lineWidth = 6; x.beginPath(); x.arc(X, Y, r, 0, 7); x.stroke(); x.fillStyle = i % 3 ? '#241c36' : '#ff5a80'; x.beginPath(); x.arc(X, Y, r * 0.55, 0, 7); x.fill(); }
    });
    map.wrapS = THREE.RepeatWrapping; map.anisotropy = 4; sky.ground = new THREE.Group(); sky.add(sky.ground); sky.ground.add(sky.land = rolling(map));
    const mat = new THREE.MeshToonMaterial({ gradientMap: RAMP, vertexColors: true, fog: false, color: 0xb890b0 }); sky.lamps = [];
    for (const [x, z, s, k, ry] of [[250, -560, 24, 0, -0.35], [-110, -680, 22, 1, 0.3], [-300, -590, 26, 0, 0.45], [90, -720, 15, 2, 0], [440, -480, 24, 1, -0.6], [-460, -430, 24, 2, 0], [40, 640, 30, 0, 3.1]]) {
      const y = -Math.hypot(x, z) * 0.172, m = new THREE.Mesh(stageGeo[k], mat); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = ry; sky.ground.add(m);
    }
    const cone = new THREE.CylinderGeometry(46, 3, 520, 20, 1, true).translate(0, 260, 0);
    [[-330, -560, 0xff4f80], [-190, -640, 0x8a6cff], [-20, -700, 0x5cd6ff], [160, -650, 0xff4f80], [330, -580, 0xffc24a]].forEach(([x, z, c]) => {
      const m = new THREE.Mesh(cone, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) } }, vertexShader: 'varying vec2 q;varying float k;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);k=abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;varying vec2 q;varying float k;void main(){gl_FragColor=vec4(c*pow(1.-q.y,1.6)*smoothstep(0.,.9,k)*.34,1.);}' }));
      m.position.set(x, -Math.hypot(x, z) * 0.172, z); m.renderOrder = -7; sky.ground.add(m); sky.lamps.push(m);
    });
    const bolt = canvasTex(256, 512, (x, w, h) => { const go = (X, Y, a, l, wd) => { x.beginPath(); x.moveTo(X, Y); const ps = [[X, Y]]; for (let i = 0; i < l; i++) { X += Math.sin(a) * 26 + (Math.random() - 0.5) * 44; Y += Math.cos(a) * 30; x.lineTo(X, Y); ps.push([X, Y]); } for (const [k, c] of [[7, 'rgba(150,130,255,.16)'], [3.4, 'rgba(190,180,255,.4)'], [1, '#ffffff']]) { x.lineWidth = wd * k; x.strokeStyle = c; x.stroke(); } return ps; }; x.lineJoin = 'round'; const p = go(w / 2, 6, 0, 16, 5); go(...p[5], 0.75, 6, 3); go(...p[9], -0.8, 5, 2.5); });
    sky.bolts = [[-250, 130, -760, 150], [120, 170, -790, 180], [370, 120, -700, 140]].map(([x, y, z, s]) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: bolt, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.scale.set(s, s * 2, 1); m.renderOrder = -8; sky.add(m); return m; });
  }
  if (W.ice) {                                                      // a frozen ocean below, water jets on its horizon, and aurora overhead
    const map = canvasTex(2048, 1024, (x, w, h) => {
      x.fillStyle = '#a9d8ea'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) { x.globalAlpha = 0.35; x.fillStyle = ['#d8f2fb', '#86c2e0', '#c4e6f4', '#f2fbff'][i % 4]; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 40 + Math.random() * 130, 20 + Math.random() * 60, Math.random() * 3, 0, 7); x.fill(); }
      for (let i = 0; i < 70; i++) { const X = Math.random() * w, Y = Math.random() * h, a = Math.random() * 6.3, l = 200 + Math.random() * 500, b = (Math.random() - 0.5) * 260; for (const o of [-w, 0, w]) for (const [W2, c, al] of [[9, '#eefaff', 0.8], [3.4, i % 3 ? '#a8584e' : '#3f7fae', 0.85]]) { x.globalAlpha = al; x.lineWidth = W2 * (i % 5 ? 0.7 : 1.5); x.strokeStyle = c; x.beginPath(); x.moveTo(X + o, Y); x.quadraticCurveTo(X + o + Math.cos(a) * l / 2 - Math.sin(a) * b, Y + Math.sin(a) * l / 2 + Math.cos(a) * b, X + o + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); } }
      x.globalAlpha = 1;
    });
    map.wrapS = THREE.RepeatWrapping; map.anisotropy = 4; sky.ground = new THREE.Group(); sky.add(sky.ground); sky.ground.add(sky.land = rolling(map));
    const mat = new THREE.MeshToonMaterial({ gradientMap: RAMP, vertexColors: true, fog: false, color: 0xb4cce6 }); sky.peaks = [];
    for (const [x, z, s, jet] of [[210, -590, 26, 0xeafaff], [-150, -660, 34, 0], [430, -500, 38, 0], [-400, -520, 30, 0xeafaff], [60, -700, 22, 0], [40, 640, 40, 0]]) {
      const y = -Math.hypot(x, z) * 0.172, m = new THREE.Mesh(frostGeo[0], mat); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = x; sky.ground.add(m);
      if (!jet) continue; const e = new THREE.Mesh(plumeGeo, new THREE.MeshBasicMaterial({ color: jet, transparent: true, opacity: 0.75, fog: false })); e.add(new THREE.Mesh(veilGeo, new THREE.MeshBasicMaterial({ color: jet, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })));
      e.position.set(x + 62, y, z); e.size = 44; e.scale.setScalar(44); sky.ground.add(e); sky.peaks.push(e);
    }
    sky.aurora = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
      vertexShader: 'uniform float t;varying vec2 q;void main(){q=uv;vec3 p=position;float a=uv.x*14.;p.z+=sin(a+t*.25)*46.+sin(a*2.3-t*.17)*20.;p.y+=sin(a*.7+t*.2)*20.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: 'uniform float t;varying vec2 q;void main(){float r=.62+.38*sin(q.x*95.+sin(q.x*22.+t*.5)*4.+t*.6);float a=smoothstep(0.,.34,q.y)*pow(1.-q.y,1.3)*1.5*r*smoothstep(0.,.12,q.x)*smoothstep(1.,.88,q.x);vec3 c=mix(vec3(.12,.9,.42),vec3(.55,.2,.95),smoothstep(.2,.68,q.y+.12*sin(q.x*9.+t*.3)));gl_FragColor=vec4(c*a*.62,1.);}' });
    for (const [x, y, z, w, h, ry] of [[-210, 130, -690, 900, 260, 0.28], [280, 170, -740, 820, 240, -0.3], [40, 300, -780, 1000, 240, 0.05]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 90, 1), sky.aurora); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = -7; m.frustumCulled = false; sky.add(m); }
  }
  // Toy planets far away, for scale. No fog on them, or they'd vanish.
  if (W.whale) { sky.whale = buildWhale(); sky.whale.scale.setScalar(2.6); sky.add(sky.whale); }
  sky.far = W.far.map(([k, r, x, y, z]) => {
    const m = new THREE.Mesh(geoOf(k)[0], new THREE.MeshToonMaterial({ gradientMap: RAMP, vertexColors: true, fog: false, color: W.farTint }));
    m.position.set(x, y, z); m.scale.setScalar(r); sky.add(m); return m;
  });
  return sky;
}
