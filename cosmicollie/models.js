// Everything you can see: Ollie on his board, planets, stars, the sleepy black hole and
// the starlight river they ride on. Same toy look as Farm Hop: rounded shapes, three-step
// toon light and plum ink outlines.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OL, ollieLeg, ollieBody, ollieHead, ollieAntenna } from './ollie.js';
import { WORLDS } from './worlds.js';

export const RAINBOW = [0xff8a3d, 0xffc93c, 0xc6dc45, 0x55cc6a, 0x45a9f5, 0x9b6bff];
export let W = WORLDS[0];             // the galaxy you are in
export const setWorld = i => { W = WORLDS[i]; };

// ---------- the slope ----------
// The river is described in its own coordinates: d metres along it and u metres across.
// It bends through space, so the world position is (curve(d) + u, height(u, d), -d).
export const HALF = 10, START = -70;
export let LEN = 1500;                // grows as the galaxy is upgraded
export const setLength = n => { LEN = n; };
export const curve = d => W.curve(d), curveSlope = d => W.curveSlope(d);
export function height(u, d) {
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
  p = []; n = []; c = []; i = [];
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    _n3.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3, fn = typeof color === 'function';
    if (!fn) _c.set(color);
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
  ball(rx, ry, rz, x, y, z, c, ax, ay, az) { return this.add(new THREE.SphereGeometry(1, 20, 14), c, x, y, z, ax, ay, az, rx, ry, rz); }
  hiBall(rx, ry, rz, x, y, z, c, ax, ay, az) { return this.add(new THREE.SphereGeometry(1, 40, 28), c, x, y, z, ax, ay, az, rx, ry, rz); }
  cyl(rt, rb, h, x, y, z, c, ax, ay, az) { return this.add(new THREE.CylinderGeometry(rt, rb, h, 20), c, x, y, z, ax, ay, az); }
  rbox(w, h, d, x, y, z, c, r, ax, ay, az) { return this.box(w, h, d, r, x, y, z, c, ax, ay, az); }
  cap(r, l, x, y, z, c, ax, ay, az) { return this.add(new THREE.CapsuleGeometry(r, l, 5, 12), c, x, y, z, ax, ay, az); }
  cone(r, h, x, y, z, c, ax, ay, az) { return this.add(new THREE.ConeGeometry(r, h, 16), c, x, y, z, ax, ay, az); }
  torus(R, t, arc, x, y, z, c, ax, ay, az, sx, sy, sz) { return this.add(new THREE.TorusGeometry(R, t, 8, 40, arc), c, x, y, z, ax, ay, az, sx, sy, sz); }
  box(w, h, d, r, x, y, z, c, ax, ay, az) { return this.add(new RoundedBoxGeometry(w, h, d, 3, r), c, x, y, z, ax, ay, az); }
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
export function buildOllie() {
  const root = new THREE.Group(), flip = new THREE.Group(), spin = new THREE.Group(), body = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
  root.add(flip); flip.add(spin); spin.add(body); body.add(torso); torso.add(head);
  root.scale.setScalar(1.75);

  const b = new Build();                                             // the board: a stubby longboard with the rainbow down it
  b.add(new THREE.SphereGeometry(1, 28, 14), 0xfff6e4, 0, 0.05, 0, 0, 0, 0, 0.21, 0.045, 0.74);
  RAINBOW.forEach((c, i) => b.box(0.032, 0.016, 1.02 - Math.abs(i - 2.5) * 0.11, 0.007, (i - 2.5) * 0.034, 0.092, 0, c));
  b.cone(0.05, 0.14, 0, -0.03, 0.5, 0xff7fb8, Math.PI, 0, 0);
  spin.add(b.mesh());

  body.rotation.y = -Math.PI / 2;
  const legs = [-1, 1].map(s => { const l = new Build(); ollieLeg(l, 0, 0, s * 0.3); const g = l.mesh(); g.position.set(s * 0.16, 0.085, 0); body.add(g); return g; });   // rooted at the feet, which stay on the board
  const t = new Build(); ollieBody(t, 0.42); torso.add(t.mesh());
  // Arms in two pieces, pointing straight out from the shoulder, so the elbows can bend.
  const arms = [-1, 1].map(s => {
    const band = (b, x, c) => b.torus(0.046, 0.013, Math.PI * 2, s * x, 0, 0, c, 0, Math.PI / 2, 0);
    const u = new Build(), f = new Build(), arm = new THREE.Group(), fore = new THREE.Group();
    u.cap(0.05, 0.075, s * 0.055, 0, 0, OL.SUIT, 0, 0, Math.PI / 2); band(u, 0.05, OL.PINK); band(u, 0.077, OL.ORANGE);
    f.cap(0.047, 0.07, s * 0.045, 0, 0, OL.SUIT, 0, 0, Math.PI / 2); band(f, 0.035, OL.YEL); band(f, 0.062, OL.TEAL); f.ball(0.056, 0.054, 0.054, s * 0.118, 0, 0, OL.ORANGE).ball(0.02, 0.026, 0.02, s * 0.11, 0.048, -0.012, OL.ORANGE);
    fore.add(f.mesh()); fore.position.x = s * 0.115; arm.add(u.mesh(), fore); arm.position.set(s * 0.14, 0.5, 0); torso.add(arm); arm.fore = fore; return arm;
  });
  const h = new Build(); ollieHead(h, 0); head.add(h.mesh()); head.position.y = 0.8;
  const tail = new THREE.Group(), tb = new Build();                   // the daisy antenna, on its spring
  ollieAntenna(tb); tail.add(tb.mesh()); tail.position.set(0.2, 0.17, 0.12); head.add(tail);

  return { root, flip, spin, body, torso, head, legs, arms, tail };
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
const planetGeo = [PLANETS, REEF].map(set => set.map(f => ['happy', 'sleepy'].map(mood => { const b = new Build(); f(b); face(b, 0.93, 1, mood, 0.12); return b.geo(); })));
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
    b.box(1.5, 0.08, 0.36, 0.04, s * 0.6, rampLift(t) + 0.1, -t * RAMP_LEN, [0xffc93c, 0xff8a3d, 0xff7fb8][k], Math.atan(RAMP_H * 1.6 * t ** 0.6 / RAMP_LEN), s * 0.5, 0);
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
  } else b.cone(2.3, 4.2, 1.2, 5.6, 0.6, 0x5aa9ff, 0.1, 0, -0.45).torus(2.05, 0.42, Math.PI * 2, 0.25, 3.95, 0.35, 0xfff4e6, Math.PI / 2, 0.25, 0).ball(0.7, 0.7, 0.7, 2.2, 7.4, 0.8, 0xfff4e6);
  g.add(b.mesh());
  const ring = new Build();
  if (W.reef) ring.add(new THREE.TorusGeometry(4.7, 1.15, 14, 60), (x, y, z) => Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6) % 2 ? 0xfff4e6 : 0xff7f6a, 0, -2.7, 0, Math.PI / 2, 0, 0);
  else [[6.2, 0.55, 0xff8a3d], [7.4, 0.42, 0xff5fa2], [8.4, 0.26, 0x9b6bff]].forEach(([R, t, c]) => ring.torus(R, t, Math.PI * 1.75, 0, 0, 0, c, Math.PI / 2, 0, R, 1, 1, 0.5));
  g.ring = ring.mesh(); g.ring.rotation.x = 0.22; g.add(g.ring);
  return g;
}

// ---------- the starlight river ----------
export function buildSlope() {
  const g = new THREE.Group(), STEP = 1.5, rows = Math.round((LEN - START) / STEP), cols = 18;
  const pos = [], uv = [], idx = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const d = START + r * STEP, u = (c / cols * 2 - 1) * HALF;
    place(_v, u, d); pos.push(_v.x, _v.y, _v.z); uv.push(u, d);
    if (r < rows && c < cols) { const a = r * (cols + 1) + c, e = a + cols + 1; idx.push(a, a + 1, e, a + 1, e + 1, e); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const R = W.river, v3 = a => ({ value: new THREE.Vector3(...a) });
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { t: { value: 0 }, fog: { value: new THREE.Color(W.fog) }, glow: { value: 0 }, ca: v3(R.a), cb: v3(R.b), ce: v3(R.edge), cl: v3(R.line), cw: v3(R.swell), web: { value: R.web } },
    vertexShader: 'varying vec2 q;varying float z;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: `
      uniform float t,glow,web;uniform vec3 fog,ca,cb,ce,cl,cw;varying vec2 q;varying float z;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      void main(){
        float e=abs(q.x)/${HALF.toFixed(1)};
        vec3 c=mix(ca,cb,smoothstep(-.4,.9,sin(q.y*.045)));
        c=mix(c,ce,smoothstep(.45+web*.17,1.,e)*.75);
        // slow swells, drawn as flat bands like painted water
        float w=sin(q.y*.55+sin(q.x*.5+q.y*.07)*1.6+t*1.2);
        c+=cw*smoothstep(.55,.62,w);
        float f=sin(q.y*.23+q.x*.35+sin(q.y*.4)*.9-t*.8);
        float fade=1.-smoothstep(50.,130.,z);
        c=mix(c,cl,smoothstep(.975,.985,f)*.55*fade*(1.-web*.6));
        // light dancing on the shallows
        if(web>0.){vec2 p=q*vec2(.8,.5);float b=sin(p.x+sin(p.y*1.3+t*.6)*1.2)+sin(p.y*1.1+sin(p.x*1.4-t*.5)*1.3);c+=cl*(1.-smoothstep(.05,.16,abs(b)))*.2*fade;}
        // stars caught in the current
        vec2 g=q*vec2(.9,.55),i=floor(g),o=fract(g)-.5;float r=h(i);
        vec2 k=(vec2(h(i+7.),h(i+13.))-.5)*.7;
        c+=vec3(1.,.95,.8)*step(.72,r)*smoothstep(.09,.05,length((o-k)*vec2(1.,1.6)))*(.45+.4*sin(t*2.+r*60.))*fade;
        c+=vec3(.12,.08,.02)*glow;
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
    const p = []; for (let i = 0; i < n; i++) { _v.randomDirection().multiplyScalar(850); p.push(_v.x, _v.y, _v.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    sky.add(new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, color: 0xfff1d6, size: 2.2 * size * Math.min(devicePixelRatio, 2), sizeAttenuation: false, transparent: true, opacity: o, fog: false, depthWrite: false })));
  }
  // Toy planets far away, for scale. No fog on them, or they'd vanish.
  if (W.whale) { sky.whale = buildWhale(); sky.whale.scale.setScalar(2.6); sky.add(sky.whale); }
  sky.far = W.far.map(([k, r, x, y, z]) => {
    const m = new THREE.Mesh(geoOf(k)[0], new THREE.MeshToonMaterial({ gradientMap: RAMP, vertexColors: true, fog: false, color: W.farTint }));
    m.position.set(x, y, z); m.scale.setScalar(r); sky.add(m); return m;
  });
  return sky;
}
