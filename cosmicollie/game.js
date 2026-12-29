// Cosmic Ollie: surf a river of starlight, gather energy, then flick to warp to the next galaxy.
import * as THREE from 'three';
import * as M from './models.js';
import { WORLDS } from './worlds.js';
import { TRICKS, CLEAN, BARELY } from './tricks.js';
import { t, apply, next as nextLang } from './lang.js';
import { music } from './music.js';
import { makeParty } from './party.js';
import { makeAccount } from './account.js';

const $ = id => document.getElementById(id), { sin, cos, abs, min, max, PI, floor, ceil, random, atan, atan2, hypot, round, exp, sign } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ease = (k, dt) => 1 - exp(-k * dt);
const DEBUG = new URLSearchParams(location.search).has('debug'), TOUCH = matchMedia('(pointer: coarse)').matches;

// ---------- tuning ----------
const LY = 2.5, farOf = i => WORLDS[i].goal * LY;    // light years per energy, and how far away the next galaxy is
let GOAL = 400, SPAN = 0.75, NEED = [0, 60, 170];                 // energy that gets you there, and energy before each size of planet (see worlds.js)
const PAY = [10, 18, 32], RADIUS = [1.15, 1.75, 2.5];
const RIBBON = 0.95;              // how strongly the thumb ribbon steers, against the keys at 1
let GRAV = 17;                    // each galaxy can have its own
const POWER_AT = 2500;
const COLORS = [0xffd24a, 0xff7fb8, 0x6cc8ff];

// ---------- saved progress ----------
const day = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const POOL = [['yellow', 60], ['pink', 60], ['blue', 60], ['planet', 12], ['big', 3], ['spin', 6], ['clean', 1], ['chain', 20], ['warp', 1], ['far', 2500], ['trick-ollie', 12], ['trick-front-flip', 3], ['trick-back-flip', 3], ['trick-left-360', 3], ['trick-right-360', 3], ['trick-grind', 6]];
const BEST_OF = new Set(['chain']);   // these keep the best single go; the rest add up through the day
// w: each galaxy's slope level, pickups to spend and best warp. at: the one you were last in. open: how many you can visit.
let save = { best: 0, bank: 0, powers: 0, next: 0, runs: 0, day: '', quests: [], w: null, at: 0, open: 1 };
try { Object.assign(save, JSON.parse(localStorage.getItem('cs-save'))); } catch { /* first visit */ }
save.tricks ||= {};                                                 // by id: { n: times landed in play, open: unlocked }
if (save.ollies) { save.tricks['trick-ollie'] = { n: save.ollies }; } delete save.ollies; for (const q of save.quests || []) for (const f in q) if (q[f] === 'ollie') q[f] = 'trick-ollie';
if (!Array.isArray(save.w)) { save.w = [{ level: save.level || 1, dust: save.dust || [0, 0, 0], best: save.best || 0, runs: save.runs || 0 }]; if (save.best >= 1000) save.open = 2; }   // from when there was one galaxy
WORLDS.forEach((_, i) => { save.w[i] = { level: 1, dust: [0, 0, 0], best: 0, runs: 0, ...save.w[i] }; });
if (!save.ly) {                                                      // every galaxy used to be 1000 ly away: turn old bests into today's light years
  save.w.forEach((w, i) => { const f = farOf(i), was = ([400, 450, 500, 480, 660][i] || 0) * LY; w.best = w.best >= 1000 ? max(f, round(w.best / 1000 * was)) : min(f - 1, round(w.best / 1000 * was)); });
  save.best = max(...save.w.map(w => w.best)); save.ly = 1;
}
save.w.forEach((w, i) => { if (w.best >= farOf(i)) save.open = max(save.open | 0, i + 2); });        // a galaxy added since you got this far is open
save.open = clamp(save.open | 0, 1, WORLDS.length); save.at = clamp(save.at | 0, 0, save.open - 1);
const head_ = new THREE.Vector3();
let party = null;                 // racing with friends (see party.js); party.race while one is on
let at = save.at;                 // the galaxy on screen; you can look at one you haven't reached yet
const me = () => save.w[at], levels = () => WORLDS[at].levels, lv = () => levels()[(party?.race?.l ?? me().level) - 1], locked = () => at >= save.open;
let account = null, handed = false;      // cloud saves (see account.js); handed: another save has just taken this one's place
const store = () => { if (handed) return; account?.changed(); try { localStorage.setItem('cs-save', JSON.stringify(save)); } catch { /* private window */ } };
function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
function freshQuests() {
  if (save.day === day()) return;
  save.day = day(); const top = max(...save.w.map(w => w.level));
  const r = rng([...save.day].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)), p = POOL.map((q, i) => i).filter(i => !(POOL[i][0] === 'big' && top < 4) && !(POOL[i][0] === 'warp' && top < 3) && !(TRICKS[POOL[i][0]] && !knows(POOL[i][0])));   // only what this level can offer
  save.quests = [0, 1, 2].map(() => ({ id: POOL[p.splice(floor(r() * p.length), 1)[0]][0], n: 0 }));
  store();
}
const goalOf = q => POOL.find(p => p[0] === q.id)[1];
function quest(id, n = 1) {
  for (const q of save.quests) if (q.id === id && q.n < goalOf(q)) {
    q.n = min(goalOf(q), BEST_OF.has(id) ? max(q.n, n) : q.n + n);
    if (q.n >= goalOf(q)) { addPower(800); pop(t('done')); music.sfx('quest'); }
  }
}
function addPower(ly) { save.bank += ly; while (save.bank >= POWER_AT) { save.bank -= POWER_AT; save.powers++; } }
const POWERS = ['magnet', 'shield', 'glow'], powerName = () => POWERS[save.next % 3];

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
let ratio = min(devicePixelRatio, 2);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1400);
scene.fog = new THREE.Fog(0, 80, 270);
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.3); sun.position.set(-4, 8, 6); scene.add(sun);
let sky = null, hole = null; const skies = [], holes = [];
let slope = null;
function buildSlope() { M.setLength(lv().len); if (slope) { scene.remove(slope); slope.traverse(o => o.geometry?.dispose()); slope.mat.dispose(); } slope = M.buildSlope(); scene.add(slope); }
let ollie = M.buildOllie(), worn = 1; scene.add(ollie.root);
function wear(seat) { if (seat === worn) return; worn = seat; scene.remove(ollie.root); ollie.root.traverse(o => o.geometry?.dispose()); ollie = M.buildOllie(seat); scene.add(ollie.root); }

const sprite = (map, color, opacity) => new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
const aura = sprite(M.glowTex, 0xffe9a8, 0.5); scene.add(aura);
const galaxy = sprite(M.galaxyTex[0], 0xffffff, 1); scene.add(galaxy);
const blobMat = new THREE.MeshBasicMaterial({ map: M.glowTex, color: 0x0d0630, transparent: true, opacity: 0.6, depthWrite: false });
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);

// Instances: one draw call per kind of small thing, plus one for its outline.
function pool(geo, cap, colored) {
  const m = new THREE.InstancedMesh(geo, M.SOLID, cap), o = new THREE.InstancedMesh(geo, M.INK, cap);
  o.instanceMatrix = m.instanceMatrix; m.frustumCulled = o.frustumCulled = false; m.count = o.count = 0;
  if (colored) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  scene.add(m, o);
  return { m, o, cap, n: 0, start() { this.n = 0; }, put(mat, color) { if (this.n >= cap) return; m.setMatrixAt(this.n, mat); if (color) m.setColorAt(this.n, color); this.n++; }, end() { m.count = o.count = this.n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
}
const stars = pool(M.starGeo, 340, true), wisps = pool(M.wispGeo, 80, true), rocks = pool(M.rockGeo, 40), ramps = pool(M.rampGeo[0], 8);
const jellies = pool(M.jellyGeo, 12, true), corals = M.coralGeo.map(g => pool(g, 24)), plumes = pool(M.plumeGeo, 40, true);
const targets = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: M.beamTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), 20); targets.frustumCulled = false; targets.renderOrder = 2; scene.add(targets);
const rings = pool(M.buildRing(), 14);
const bits = (() => { const m = new THREE.InstancedMesh(M.starGeo, new THREE.MeshBasicMaterial({ fog: false }), 150); m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(450), 3); scene.add(m); return m; })();
const blobs = new THREE.InstancedMesh(blobGeo, blobMat, 340); blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs);
const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 130); streaks.frustumCulled = false; scene.add(streaks);
const arrows = new THREE.InstancedMesh(M.arrowGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -60 }), 160); arrows.frustumCulled = false; arrows.renderOrder = 2; arrows.setColorAt(0, new THREE.Color()); scene.add(arrows);
const BUB = 110, bubbles = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: M.bubbleTex, color: 0xd8fff8, size: 0.9, transparent: true, opacity: 0.6, depthWrite: false, fog: false })); bubbles.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BUB * 3), 3)); bubbles.frustumCulled = false; scene.add(bubbles);
const JELLY = [0xffa0c8, 0xc9a4ff, 0xffbe8f].map(c => new THREE.Color(c));
const C3 = COLORS.map(c => new THREE.Color(c)), WHITE = new THREE.Color(0xffffff), STEAM = new THREE.Color(0xe8fbff), LAVA = new THREE.Color(0xff8a2e), FIRE = new THREE.Color(0xff9a3a), GLOW = new THREE.Color(0xffd45a);

// The wake left behind the board.
const WN = 90, wakeP = new Float32Array(WN * 6), wakeC = new Float32Array(WN * 8), wakeGeo = new THREE.BufferGeometry();
wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakeP, 3)); wakeGeo.setAttribute('color', new THREE.BufferAttribute(wakeC, 4));
{ const ix = []; for (let i = 0; i < WN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); wakeGeo.setIndex(ix); }
const wake = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); wake.frustumCulled = false; wake.renderOrder = 2; scene.add(wake);
let wakePts = [];
// The wind-up shows as a little dial of light under the board.
const ARC = 48, arcGeo = new THREE.RingGeometry(0.2, 0.36, ARC, 1, PI / 2, -PI * 2), arc = new THREE.Mesh(arcGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })), arcBack = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.42, ARC, 1), new THREE.MeshBasicMaterial({ color: 0x24123a, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
arc.renderOrder = 4; arcBack.renderOrder = 3; scene.add(arcBack, arc);

// The ring he bursts through at the top of the last jump, and the ripples it leaves.
const gate = new THREE.Mesh(rings.m.geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); gate.visible = false; scene.add(gate);
const shocks = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(M.shockGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); m.visible = false; m.t = 1; scene.add(m); return m; });
function shock(p, dir) { const m = shocks.find(s => s.t >= 1); if (!m) return; m.t = 0; m.position.copy(p); m.lookAt(_w.copy(p).add(dir)); m.visible = true; }
function drawGate(dt, p) {
  if (G.mode === 'leap') { const k = clamp(G.t / (P.hang * 0.75), 0, 1); gate.visible = true; gate.material.opacity = k; gate.scale.setScalar(0.62 * (1 - (1 - k) ** 3 * cos(k * 5))); gate.rotateZ(dt * 3); }
  else if (G.mode === 'fly' && fly.t < 0.7) {
    const k = fly.t / 0.7; gate.scale.setScalar(0.62 + 1.5 * (1 - (1 - k) ** 2)); gate.material.opacity = (1 - k) ** 1.5; gate.rotateZ(dt * 3);
    if (fly.puffs < 4 && fly.t > fly.puffs * 0.11) { fly.puffs++; shock(_v.copy(p).setY(p.y + 1), fly.dir); }
  } else gate.visible = false;
  for (const m of shocks) if (m.t < 1) { m.t = min(1, m.t + dt / 0.6); const e = 1 - (1 - m.t) ** 2; m.scale.setScalar(1.5 + e * 9); m.material.opacity = (1 - m.t) * 0.75; m.visible = m.t < 1; }
}
// ---------- the run ----------
const G = { mode: 'title', time: 0, paused: false, cardT: 0 };
const P = { u: 0, d: 0, y: 0, vu: 0, v: 0, vy: 0, air: false, spin: 0, spun: 0, stun: 0, safe: 0, lean: 0, crouch: 0, boost: 0, gvy: 0, pipe: 0, tilt: 0, low: 0 };      // pipe: which side of a half-pipe he has jumped off, -1 or 1. tilt: how far he leans with the wall under him
let items = [], rampList = [], flows = [], pipes = [], grinds = [], moons = [], energy = 0, shown = 0, chain = 0, chainColor = -1, counts = [0, 0, 0], bumps = 0, gap = 40, magnet = false, shield = false, stage = 0, first = 0, fly = null, steer = 0, bitN = 0;
const planetPool = [[], [], []];

// What a galaxy puts in the river and beside it: its rock, its springs, and three things for the banks.
const kit = w => [w.reef ? M.urchinGeo : w.io ? M.lavaGeo : w.ice ? M.burrGeo : w.metal ? M.maceGeo : M.rockGeo, w.io ? M.ventGeo : M.jellyGeo, ...(w.io ? M.isleGeo : w.ice ? M.frostGeo : w.metal ? M.stageGeo : M.coralGeo)];
// Go to a galaxy: its river, sky, light, creatures and song.
function travel(i, onward) {
  clearItems(); planetPool.forEach(p => { p.forEach(m => scene.remove(m)); p.length = 0; });
  at = i; if (!locked() && !G.trip) { save.at = i; store(); }
  const w = WORLDS[i]; M.setWorld(i); GRAV = w.grav || 17; GOAL = w.goal; SPAN = 750 / farOf(i); NEED = w.need;
  if (sky) scene.remove(sky, hole);
  sky = skies[i] ||= M.buildSky(); hole = holes[i] ||= M.buildHole(); scene.add(sky, hole);
  scene.fog.color.set(w.fog); hemi.color.set(w.light[0]); hemi.groundColor.set(w.light[1]); sun.color.set(w.light[2]);
  galaxy.material.map = M.galaxyTex[i];
  ramps.m.geometry = ramps.o.geometry = M.rampGeo[i]; rocks.m.geometry = rocks.o.geometry = kit(w)[0];
  jellies.m.geometry = jellies.o.geometry = kit(w)[1]; corals.forEach((c, k) => { c.m.geometry = c.o.geometry = kit(w)[2 + k]; });
  Object.assign(bubbles.material, { map: w.reef ? M.bubbleTex : M.glowTex, size: w.io ? 0.55 : w.ice ? 0.42 : w.metal ? 0.38 : 0.9, opacity: w.reef ? 0.6 : 0.95 }); bubbles.material.color.set(w.io ? 0xffa040 : w.ice ? 0xffffff : w.metal ? 0xffc27a : 0xd8fff8);
  document.body.style.background = w.sky[0][1]; buildSlope(); if (onward) music.segue(i); else { music.song(i); cam.snap = true; }
}

function clearItems() {
  for (const o of items) if (o.mesh) { o.mesh.visible = false; planetPool[o.kind].push(o.mesh); }
  for (const m of moons) scene.remove(m.mesh);
  for (const g of grinds) { scene.remove(g.mesh); g.mesh.geometry.dispose(); }
  items = []; rampList = []; flows = []; pipes = []; grinds = []; moons = [];
}
// Lay out the river: a row of something every so often, ramps at fixed spots, and room to land after each.
function layOut(seed) {
  clearItems();
  const r = rng(seed), add = o => { o.phase = r() * 6; o.u += off; items.push(o); return o; };
  let off = 0;                                                       // a wide river has two lanes, and a pattern in each
  const col = () => floor(r() * 3);
  const line = (d, n, c, f, type = 'star', step = 2.3) => { for (let i = 0; i < n; i++) add({ type, c, u: clamp(f(i), -8.6, 8.6), d: d + i * step, up: 1 }); };
  const planet = (d, u, kind) => { const mesh = planetPool[kind].pop() || M.buildPlanet(kind); mesh.visible = false; scene.add(mesh); add({ type: 'planet', kind, u, d, up: RADIUS[kind] + 0.35, mesh, ready: null }); };
  const L = lv(), { reef, io, pipe, metal, grav, air: A = 1, spring = 9 } = WORLDS[at], springs = reef || io, long = !!grav;
  // where a jump is x metres after take-off, where gravity is low and jumps are long
  const arcUp = (x, v) => { const s = x / 23; return 1.7 + v * s - GRAV / 2 * s * s; };
  let d = 44, seen = 0, nextRamp = 150, last = -1;
  line(d, 8, col(), () => 0); d = 74;
  while (d < M.LEN - 118) {
    const p = d / M.LEN;
    if (d >= nextRamp && d < M.LEN - 170) {
      const u = (r() - 0.5) * (pipe ? 13 : 9), c = col();
      rampList.push({ u, d }); line(d - 9, 3, c, () => u);
      for (let i = 0; i < 9; i++) { const q = (i + 1) / 10; add({ type: i === 4 ? 'wisp' : 'star', c, u, d: d + M.RAMP_LEN + 2 + i * 2.7, up: long ? arcUp(2 + i * 3.6, 10.3) : 1.6 + 13 * q * (1 - q) + (1 - q) * 0.8 }); if (long) items[items.length - 1].d = d + M.RAMP_LEN + 2 + i * 3.6; }
      if (metal && r() < 0.65) {                                     // a high rail to come down on, out beyond the ramp
        const j = items.length - 9, g = layGrind({ d: d + M.RAMP_LEN + 14, len: 36 + r() * 14, u, k: (r() - 0.5) * 7, h0: 3.7, h1: 1.7 }); items.splice(j + 4, 5).forEach(o => { if (o.mesh) scene.remove(o.mesh); });
        starRail(add, g, c); for (const x of [16, 20, 24]) add({ type: 'wisp', c: (c + 1) % 3, u, d: d + M.RAMP_LEN + x * A, up: arcUp(x * A, 17.6) + 0.6 });
        nextRamp = d + 240 + r() * 50; d = g.d + g.len + 24; continue;
      }
      for (const x of [17, 21, 25]) add({ type: 'wisp', c: (c + 1) % 3, u, d: d + M.RAMP_LEN + x * A, up: long ? arcUp(x * A, 17.6) : HIGH });      // for a charged ollie off the lip
      nextRamp = d + 230 + r() * 50; d += 52 * A; continue;
    }
    let k; do { k = floor(r() * (pipe ? 9 : springs || metal ? 8 : 6)); if (k === 8 || (metal && k === 7)) k = 6; } while (k === last); if ((springs || pipe || metal) && !seen++) k = 6; if (pipe && k === 6 && d > M.LEN - 215) k = 0; last = k;      // the reef opens with a jelly
    const c = col(), a = (r() - 0.5) * 9, w = r() * 6, d1 = d; off = pipe && k < 6 && k !== 1 ? (r() < 0.5 ? -6.5 : 6.5) : 0;
    if (k === 0) { line(d, 9, c, i => sin(i * 0.5 + w) * 5); d += 28 * L.gap; }
    else if (k === 1) {                                              // a fork: two colors, one rock between
      const w1 = pipe ? 8 : 5.4; line(d, 7, c, () => -w1); line(d, 7, (c + 1 + floor(r() * 2)) % 3, () => w1); add({ type: 'rock', u: 0, d: d + 7, up: 1.1, s: 1.35, sway: reef ? 2.6 : 0, fall: io ? 1 : 0 }); d += 26 * L.gap;
    } else if (k === 2) { line(d, 4, c, i => a + (i % 2 ? 2.4 : -2.4), 'wisp', 5); d += 27 * L.gap; }
    else if (k === 3 || k === 4) {                                   // planets, bigger ones further down
      const kind = min(L.kind, p < 0.18 ? 0 : p < 0.45 ? (r() < 0.6 ? 1 : 0) : p < 0.62 ? 1 : (r() < 0.6 ? 2 : 1));
      planet(d + 6, a, kind); if (r() < 0.55) planet(d + 12, a > 0 ? a - 8 : a + 8, max(0, kind - 1));
      line(d - 3, 3, c, () => a); d += 28 * L.gap;
    } else if (k === 6 && pipe) d = layPipe(add, r, d, c, p);
    else if (k === 6 && metal) d = layRails(add, r, d, c, p);
    else if (k === 6) {                                              // jellies: bounce from one to the next, stars along each arc
      const n = p > 0.35 && r() < 0.6 && d < M.LEN - 215 ? 2 : 1; let u = a * 0.7; line(d - 7, 3, c, () => u);
      for (let j = 0; j < n; j++) {
        const to = clamp(u + (r() - 0.5) * 7, -6, 6); add({ type: 'jelly', u, d, up: 0.9, c: floor(r() * 3), sq: 0 });
        for (let i = 1; i <= 9; i++) { const x = i * 3.6 * A, s = x / 23; add({ type: i === 5 ? 'wisp' : 'star', c: (c + j) % 3, u: lerp(u, to, i / 9), d: d + x, up: io ? arcUp(x, spring + 5.7) : 1.6 + 14.7 * s - 8.5 * s * s }); }
        for (const x of [27, 31, 35]) add({ type: 'wisp', c, u: lerp(u, to, min(1, x / 32)), d: d + x * A, up: io ? arcUp(x * A, spring + 13) : 16 });      // up here only with a charged ollie
        u = to; d += 40 * A;
      }
      d += 8 * A;
    } else if (k === 7) {                                            // a current: a fast lane that winds down the river
      const f = { d, len: 46, u: a * 0.6, w, k: 2.6 }; flows.push(f);
      for (let i = 0; i < 9; i++) add({ type: i % 4 === 3 ? 'wisp' : 'star', c, u: flowU(f, d + 3 + i * 5), d: d + 3 + i * 5, up: 1 });
      d += 60;
    } else {                                                         // rocks with a way through
      const n = p < 0.3 ? 2 : 3, hole = (r() - 0.5) * 11, way = reef ? 5 : 3.4;
      for (let i = 0; i < n; i++) { let u, g = 0; do u = (r() - 0.5) * 16; while (abs(u - hole) < way && g++ < 30); if (g < 30) add({ type: 'rock', u, d: d + i * 5, up: 1, s: 1 + r() * 0.5, sway: reef ? 1.7 : 0, fall: io && i !== 1 ? (u > 0 ? 1 : -1) : 0 }); }
      line(d, 5, c, () => hole); d += 26 * L.gap;
    }
    if (off) {                                                       // something for the other lane
      off = -off; const q = r(), c2 = (c + 1) % 3;
      if (q < 0.4) line(d1 + 5, 6, c2, i => sin(i * 0.6 + w) * 3); else if (q < 0.65) { planet(d1 + 13, -a * 0.6, min(L.kind, p < 0.3 ? 0 : 1)); line(d1 + 3, 3, c2, () => -a * 0.6); }
      else if (q < 0.85) line(d1 + 4, 3, c2, i => (i % 2 ? 2 : -2), 'wisp', 6); else { add({ type: 'rock', u: a, d: d1 + 10, up: 1.1, s: 1.4, sway: 2.2 }); line(d1 + 4, 4, c2, () => a > 0 ? a - 5 : a + 5); }
      off = 0; d -= (d - d1) * 0.2;
    }
  }
  line(M.LEN - 92, 9, col(), () => 0);
  for (const o of items) o.u0 = o.u;
  items.sort((x, y) => x.d - y.d); first = 0;
}
// A half-pipe jump: a trail up the wall, an arc of pickups above the lip, wisps higher still for a charged
// ollie, and sometimes a trail on across to the other wall. Returns where the next thing can go.
const PIPE = 14;                                                     // how fast he leaves the lip after a full climb
function layPipe(add, r, d, c, p) {
  const side0 = r() < 0.5 ? -1 : 1, n = p > 0.25 && r() < 0.65 && d < M.LEN - 320 ? 2 : 1, span = M.pipeSpan(), rim = M.wall(M.HALF - M.LIP);
  for (let j = 0; j < n; j++) {
    const side = j ? -side0 : side0, go = 17.5 + 8 * d / M.LEN, L0 = j ? -13 : 0, k = go / 16, lip = d + (span - L0) * k;
    pipes.push({ side, lip, k, span, from: L0 });
    for (let L = L0 + 2; L < span - 1; L += 3) { const l = abs(L), u = M.surfU(l), q = M.wallTilt(u), x = u - sin(q); add({ type: 'star', c: (c + j) % 3, u: side * sign(L || 1) * x, d: lip - (span - L) * k, up: M.wall(u) + cos(q) - M.wall(x) }); }
    const T = 2 * PIPE / GRAV, air = (s, v, type, c) => { const u = M.pipeU(s * GRAV / 2 / v); add({ type, c, u: side * u, d: lip + s * go, up: rim + v * s - GRAV / 2 * s * s + 1 - M.wall(u) }); };
    for (let i = 0; i < 9; i++) air(T * (0.1 + i * 0.1), PIPE, i % 2 ? 'star' : 'wisp', (c + j) % 3);
    for (const s of [1.1, 1.4, 1.7]) air(s, PIPE + 6.5, 'wisp', (c + j + 1) % 3);
    d = lip + T * 1.15 * go;
  }
  return d + 14;
}
// Rails: easy hops onto a low one, and further down two or three in a row, each a jump from the last.
const grindU = (g, d) => g.u + g.k * smooth((d - g.d) / g.len), grindY = (g, d) => M.height(grindU(g, d), d) + lerp(g.h0, g.h1, smooth((d - g.d) / g.len));
function layGrind(g) {
  g.mesh = M.buildGrind(g.len, (x, v) => { const d = g.d + x, u = grindU(g, d); return v.set(M.curve(d) + u, grindY(g, d), -d); }, (x, v) => M.place(v, grindU(g, g.d + x), g.d + x));
  scene.add(g.mesh); grinds.push(g); return g;
}
function starRail(add, g, c) { for (let x = 4, i = 0; x < g.len - 1; x += 4.2, i++) add({ type: i % 3 === 2 ? 'wisp' : 'star', c, u: grindU(g, g.d + x), d: g.d + x, up: lerp(g.h0, g.h1, smooth(x / g.len)) + 1, high: true }); }
function layRails(add, r, d, c, p) {
  const n = p < 0.25 ? 1 : p < 0.55 ? 1 + floor(r() * 2) : 2 + floor(r() * 2); let u = (r() - 0.5) * 8; d += 14;
  for (let i = 0; i < 3; i++) add({ type: 'star', c, u, d: d - 13 + i * 2.3, up: 1 }); for (let i = 0; i < 2; i++) add({ type: 'star', c, u, d: d - 5 + i * 3, up: 2 + i * 0.8 });
  for (let j = 0; j < n; j++) {
    const len = 28 + r() * 14; if (d + len > M.LEN - 130) break;
    const k = clamp(u + (r() - 0.5) * 7, -6.5, 6.5) - u, g = layGrind({ d, len, u, k, h0: 1.7, h1: 1.7 + r() * 0.8, first: !j }); starRail(add, g, (c + j) % 3);
    const e = u + k, to = clamp(e + (r() < 0.5 ? -1 : 1) * (2 + r() * 1.6), -6.5, 6.5); d += len;
    if (j < n - 1 && d + 45 < M.LEN - 130) for (let i = 1; i < 4; i++) { const q = i / 4; add({ type: i === 2 ? 'wisp' : 'star', c: (c + j) % 3, u: lerp(e, to, q), d: d + 14 * q, up: g.h1 + 1 + 5 * q * (1 - q), high: true }); }
    u = to; d += 14;
  }
  return d + 12;
}
const flowU = (f, d) => clamp(f.u + sin((d - f.d) * 0.13 + f.w) * f.k, -6.8, 6.8);
const HIGH = 11.6;
function rampAt(u, d) { for (const r of rampList) if (d >= r.d && d <= r.d + M.RAMP_LEN && abs(u - r.u) < M.RAMP_W) return M.rampLift((d - r.d) / M.RAMP_LEN); return 0; }
const floorAt = (u, d) => M.height(u, d) + rampAt(u, d);

const screen = c => { for (const k of ['title', 'surf', 'fly', 'card-up']) document.body.classList.toggle(k, k === c); };      // which screen is up (the party has classes of its own)
function toTitle() { G.trip = null; G.drop = false; document.body.classList.remove('tripping'); $('lap').hidden = true; noFlips(); tumble = null; P.grind = null; P.slide = 0; music.grind(0); P.pipe = P.tilt = P.low = 0; G.mode = 'title'; screen('title'); $('over').hidden = true; fly = null; Object.assign(P, { u: 0, d: 4, v: 0, vu: 0, air: false, spin: 0, stun: 0, lean: 0 }); P.y = floorAt(0, 4); gap = 14; energy = shown = 0; layOut(7); wakePts = []; drawTitle(); $('dist').hidden = true; account?.draw(); }
const ticks = () => { [1, 2].forEach(k => { $('tick' + k).hidden = lv().kind < k; $('tick' + k).style.left = NEED[k] / GOAL * 100 + '%'; }); };
function start(seed, trip = null) {
  const race = party?.race; if (locked() && !race) return;
  G.trip = trip; G.drop = false; $('lap').hidden = !trip; document.body.classList.toggle('tripping', !!trip);
  freshQuests();
  music.unlock(); music.play();
  layOut(seed ?? (random() * 1e9 | 0));
  Object.assign(P, { u: 0, d: 6, v: 9, vu: 0, vy: 0, air: false, spin: 0, spun: 0, stun: 0, safe: 0, lean: 0, boost: 4, gvy: -2 }); P.y = floorAt(0, 6);
  energy = 0; shown = 0; chain = 0; chainColor = -1; counts = [0, 0, 0]; bumps = 0; gap = 40; stage = 0; magnet = shield = false; fly = null; wakePts = []; steer = 0;
  G.hold = 0; if (race) { P.u = party.start().u; P.y = floorAt(P.u, 6); G.hold = 3; G.count = 4; }      // a race: everyone side by side, no power-ups, and a countdown
  else if (save.powers > 0) { const w = powerName(); save.powers--; save.next++; if (w === 'magnet') magnet = true; else if (w === 'shield') shield = true; else energy = 40; pop(t(w)); }
  save.runs++; me().runs++; store();
  ch = null; P.recent = null; P.kick = 0; P.grind = null; P.slide = 0; P.combo = 0; P.left = null; G.toldRail = false; G.told = G.toldFlip = false; P.pipe = P.tilt = P.low = 0; P.hold = false; G.flick = false; G.armed = null; noFlips(); stroke1.way = 0; tumble = null;
  G.mode = 'surf'; G.paused = false; screen('surf'); $('over').hidden = true; $('dist').hidden = true; $('flick').classList.remove('show'); drawCounts(); ticks();
  if (trip) hint(t(WORLDS[at].name), 3000); else if (race) hint(t(WORLDS[at].name), 3000); else if (WORLDS[at].hint && me().runs <= 2) hint(t(WORLDS[at].hint), 4500); else if (save.runs <= 3) hint(t(TOUCH ? 'steer' : 'keys'), 4500);
}
let hintT = 0;
function hint(s, ms) { $('hint').textContent = s; $('hint').classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => $('hint').classList.remove('show'), ms); }
function pop(s) { const e = $('pop'); e.textContent = s; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); }
function drawCounts() { counts.forEach((n, i) => { $('counts').children[i].lastChild.textContent = n; }); }

// ---------- collecting ----------
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
const parts = Array.from({ length: 150 }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), c: WHITE, s: 1 }));
function burst(p, color, n, speed = 6, size = 0.3) { for (let i = 0; i < n; i++) { const b = parts[bitN++ % 150]; b.life = b.max = 0.4 + random() * 0.4; b.p.copy(p); b.v.set((random() - 0.5) * speed * 2, random() * speed, (random() - 0.5) * speed * 2 - P.v * 0.7); b.c = color; b.s = size * (0.6 + random() * 0.8); } }

function gain(n) {
  const was = energy; energy += n;
  const kind = lv().kind, own = at ? '_' + (at + 1) : '';
  if (kind > 0 && was < NEED[1] && energy >= NEED[1]) { pop(t('got1' + own)); music.sfx('grow'); }
  else if (kind > 1 && was < NEED[2] && energy >= NEED[2]) { pop(t('got2' + own)); music.sfx('grow'); }
  else if (was < GOAL && energy >= GOAL) { pop(t('full')); music.sfx('quest'); }
}
function take(o) {
  o.gone = true; M.place(_v, o.u, o.d, o.up);
  if (o.type === 'planet') {
    G.cheer = 0.8; gain(PAY[o.kind]); quest('planet'); if (o.kind === 2) quest('big');
    burst(_v, WHITE, 16, 9, 0.45); music.sfx('planet', o.kind); P.boost = 5; buzz(18);
    o.mesh.visible = false; planetPool[o.kind].push(o.mesh); o.mesh = null;
    const mesh = M.buildPlanet(o.kind); mesh.position.copy(_v); scene.add(mesh);     // it joins you as a tiny moon
    moons.push({ mesh, k: RADIUS[o.kind], kind: o.kind, at: 0 }); if (moons.length > 5) scene.remove(moons.shift().mesh);
    return;
  }
  if (o.c === chainColor) chain++; else { chain = 1; chainColor = o.c; }
  if (chain % 10 === 0) G.cheer = 0.8;
  counts[o.c]++; drawCounts();
  gain(o.type === 'wisp' ? 3 : 1); quest(['yellow', 'pink', 'blue'][o.c]); quest('chain', chain);
  if (chain % 10 === 0) { gain(5); pop(t('chain', chain)); }
  burst(_v, C3[o.c], o.type === 'wisp' ? 8 : 4, 5, 0.24); music.collect(chain, o.type === 'wisp');
}
function bump(o, big) {
  M.place(_v, o.u, o.d, o.up); burst(_v, WHITE, 12, 8, 0.35); buzz(45);
  P.safe = 1.5; P.vu = (sign(P.u - o.u) || 1) * 9;
  if (shield) { shield = false; pop(t('shielded')); music.sfx('grow'); return; }
  ch = null; noFlips(); bumps++; chain = 0; chainColor = -1; energy = max(0, energy - 12); P.stun = 0.75; P.v = 6; P.boost = 0; G.shake = 0.5;
  pop(t(big ? 'bump' : 'rock')); music.sfx('bump');
}
function bounce(o) {
  const k = spend(); o.sq = 1; o.cd = 1; o.spent = 1; P.air = true; P.airT = 0; P.spun = 0; P.vy = (WORLDS[at].spring || 9) + (k === null ? 0 : lift('jelly', k)); if (k !== null) popped(k); P.stun = 0; P.crouch = 0; P.v = max(P.v, 21); gain(2);
  M.place(_v, o.u, o.d, 1.6); burst(_v, WORLDS[at].io ? WHITE : JELLY[o.c], 12, 7, 0.32); music.air(true); music.sfx(WORLDS[at].io ? 'geyser' : 'boing'); buzz(20);
}
// ---------- grinding ----------
// Coming down on a rail locks the board to it. He can ollie off, lean hard to one side to drop off, or ride to the end.
function catchRail(dt) {
  if (P.stun > 0) return false;
  const g = grinds.find(g => P.d >= g.d - 0.3 && P.d < g.d + g.len - 3 && abs(P.u - grindU(g, P.d)) < 1.55); if (!g || (g === P.left && P.airT < 0.25)) return false;      // hopping and coming back down on the same one is fine
  const y = grindY(g, P.d); if (P.vy - (y - grindY(g, P.d - 0.5)) * 2 * P.v > 4 || P.y > y + 0.12 || P.y - P.vy * dt < y - 0.95) return false;
  if (!touchdown(false)) return false;                              // a flip that wasn't finished
  P.air = false; P.grind = g; P.from = P.d; P.off = 0; P.hold = true; P.y = y; P.crouch = 1; if (g !== P.left) P.combo = (P.combo || 0) + 1; P.boost = max(P.boost, 4.5);
  music.air(false); music.sfx('rail', P.combo); buzz(22); sparks(16, 8); return true;
}
function sparks(n, sp) { for (let i = 0; i < n; i++) burst(_v.set(M.curve(P.d) + P.u + (random() - 0.5) * 0.7, P.y + 0.05, -P.d), [GLOW, WHITE, FIRE][floor(random() * 3)], 1, sp, 0.2); }
function leaveRail(vy) {
  const m = P.d - P.from, { pay, per } = TRICKS['trick-grind']; P.left = P.grind; P.grind = null; P.air = true; P.airT = 0; P.spun = 0; P.crouch = 0; P.vy = max(P.gvy, -9) + vy; music.grind(0); music.air(true);
  if (m < 5) return; const n = min(4, P.combo);
  gain((pay + floor(m / per)) * n); quest('trick-grind'); (save.tricks['trick-grind'] ||= { n: 0 }).n++; pop(t('trick-grind', round(m)) + (n > 1 ? ' ×' + n : '')); music.sfx('landed', n); G.cheer = 0.7;
}
function grinding(dt, s) {
  const g = P.grind; P.boost = max(P.boost, 3.5); P.u = grindU(g, P.d); P.vu = (grindU(g, P.d + 0.5) - grindU(g, P.d - 0.5)) * P.v;
  if (P.d >= g.d + g.len) { const k = spend(); leaveRail(6 + (k === null ? 0 : lift('rail', k))); if (k !== null) popped(k); else music.sfx('jump'); return; }
  const y = grindY(g, P.d); P.gvy = clamp((y - P.y) / dt, -14, 6); P.y = y; music.grind(0.7 + 0.3 * sin(G.time * 31)); if (random() < dt * 70) sparks(1, 5);
  if (abs(s) < 0.3) P.hold = false; P.off = !P.hold && abs(s) > 0.75 ? P.off + dt : 0;
  if (P.off > 0.4) { leaveRail(4); P.vu = sign(s) * 9; }
}
// ---------- the ollie ----------
// Double tap for a small one; hold the second tap to wind up a bigger one. A wound-up ollie is
// spent by letting go, or by itself off the lip of a ramp or the top of a jelly.
let trick = 'trick-ollie';                                           // the one the double tap does
const knows = id => !!(TRICKS[id].free || save.open >= TRICKS[id].galaxy || save.tricks[id]?.open), done = id => save.tricks[id]?.n || 0;
const lift = (from, k) => lerp(...TRICKS[trick][from], k);
let ch = null;                                                       // what is holding it, for how long, and how many quarters have sounded
const wound = () => ch ? clamp((ch.t - 0.15) / (TRICKS[trick].charge - 0.15), 0, 1) : 0;
function charge(id) { if (G.mode === 'surf' && !G.paused && !G.flick && !ch && P.stun <= 0) ch = { id, t: 0, q: 0 }; }
function release() {
  if (!ch) return; const k = wound(); ch = null;
  if (G.mode !== 'surf' || G.flick || P.stun > 0) return;
  if (!P.air && springAhead()) { P.recent = { k, t: 0.9 }; return; }   // it keeps for the lip of the ramp, or the jelly
  if (P.air) P.recent = { k, t: 0.3, wait: true };                    // a touch early: it goes off as he lands
  else hop(k);
}
const climbing = () => !!WORLDS[at].pipe && M.wallTilt(P.u) * sign(P.vu) > 0.15 && abs(P.vu) > 5 && P.d < M.LEN - 112;
const springAhead = () => P.grind ? P.d > P.grind.d + P.grind.len - 7 : climbing() || rampAt(P.u, P.d) > 0 || rampAt(P.u, P.d + 3) > 0 || rampAt(P.u, P.d + 7) > 0 || items.some(o => o.type === 'jelly' && !o.cd && o.d > P.d && o.d < P.d + 8 && abs(o.u - P.u) < 2);
// The ollie to add to a ramp or jelly: the one being wound up, or one let go a moment ago.
function spend() { const k = ch ? wound() : P.recent ? P.recent.k : null; ch = null; P.recent = null; return k; }
function popped(k) { P.kick = 1; P.big = k; quest(trick); (save.tricks[trick] ||= { n: 0 }).n++; music.sfx(trick, k); buzz(12 + 25 * k); if (k >= 1) pop(t(trick + '-full')); }
// Off the lip of a half-pipe. The further he has climbed, the higher he goes, so riding from wall to wall beats sitting on one.
function offLip(side, out) {
  const c = clamp((M.wall(P.u) - P.low - 1.5) / 4, 0, 1); let v = lerp(6, PIPE, c) * clamp(out / 13, 0.6, 1); const k = spend(); if (k !== null) { v += lift('pipe', k); }
  P.air = true; P.airT = 0; P.spun = 0; P.big = 0; P.pipe = side; P.hold = true; P.pipeT = 2 * v / GRAV; P.vy = v - 0.26 * P.v; P.crouch = 0; P.kick = 0.8;
  music.air(true); music.sfx('lip', (v - 6) / 15); if (k !== null) popped(k); buzz(20); M.place(_v, P.u, P.d, 0.3); burst(_v, WHITE, 14, 7, 0.34);
}
function hop(k) {
  if (P.grind) { leaveRail(lift('air', k)); P.recent = { k, t: 0.4 }; popped(k); sparks(10, 8); return; }
  P.air = true; P.airT = 0; P.spun = 0; P.crouch = 0;
  P.vy = max(min(P.gvy, P.v * 0.5), -7) + lift('air', k); P.y += 0.05; P.recent = { k, t: 0.4 };
  M.place(_v, P.u, P.d, 0.2); burst(_v, k > 0.5 ? C3[0] : WHITE, 6 + round(16 * k), 5 + 5 * k, 0.26 + 0.12 * k); music.air(true); popped(k);
}
// ---------- flips ----------
// Two swipes the same way in the air. Each pair is one full rotation, and more pairs queue up behind it.
// He has to come down almost upright again, or he wipes out.
const FLIPS = Object.keys(TRICKS).filter(id => TRICKS[id].swipe && !TRICKS[id].spin), SPINS = Object.keys(TRICKS).filter(id => TRICKS[id].spin);
let fl = { a: 0, todo: [], done: [] }, stroke1 = { way: 0, t: -1 }, tw = { a: 0, todo: [], done: [] }, tumble = null;      // tw: the same for 360s, which can go on during a flip. a: how far round the one in progress is, 0 to 1
const noFlips = () => { fl = { a: 0, todo: [], done: [] }; tw = { a: 0, todo: [], done: [] }; };
function stroke(way) {
  if (G.mode !== 'surf' || G.paused || G.flick || P.stun > 0) return;
  if (P.air && stroke1.way === way && G.time - stroke1.t < 0.65) {
    stroke1.way = 0; const id = [...FLIPS, ...SPINS].find(f => TRICKS[f].swipe === way && knows(f)); if (!id) return; const q = TRICKS[id].spin ? tw : fl; if (q.todo.length > 3) return;
    q.todo.push(id); music.sfx(TRICKS[id].spin ? 'spin' : 'flip', way); buzz(14);
  } else { stroke1.way = way; stroke1.t = G.time; if (P.air && abs(way) === 1) music.sfx('swipe', way); }
}
function turnFlips(dt) {
  if (tw.todo.length) {
    const { turn, swipe } = TRICKS[tw.todo[0]], k = min(dt / turn, 1 - tw.a); tw.a += k; P.spin += sign(swipe) * k * PI * 2;
    if (tw.a > 0.9999) { tw.done.push(tw.todo.shift()); tw.a = 0; music.sfx('round', tw.done.length); }
  }
  if (!fl.todo.length) return;
  fl.a += dt / TRICKS[fl.todo[0]].turn;
  if (fl.a >= 1) { fl.done.push(fl.todo.shift()); fl.a = fl.todo.length ? fl.a - 1 : 0; music.sfx('round', fl.done.length); }
}
// Back on the river. True if he made it.
function landFlips(soft) {
  const { a, todo, done: did } = fl, way = todo.length ? TRICKS[todo[0]].swipe : 1, did2 = tw.done; if (tw.todo.length && tw.a > 0.5) did2.push(tw.todo[0]); noFlips(); stroke1.way = 0;
  if (todo.length && a >= CLEAN) did.push(todo[0]);
  else if (todo.length && a > BARELY && !soft) { wipeout(a, way); return false; }
  did.push(...did2); if (did2.length) quest('spin', did2.length); if (!did.length) return true;      // 360s forgive you: over half way round counts
  const n = {}; for (const id of did) { n[id] = (n[id] || 0) + 1; gain(TRICKS[id].pay * (did.length > 1 ? 1.5 : 1)); quest(id); (save.tricks[id] ||= { n: 0 }).n++; }
  pop(Object.keys(n).map(id => t(id) + (n[id] > 1 ? ' ×' + n[id] : '')).join(' + ')); music.sfx('landed', did.length); G.cheer = 0.9; P.boost = 5 + did.length; buzz(25);
  M.place(_v, P.u, P.d, 0.3); for (const c of C3) burst(_v, c, 6 + 3 * did.length, 8, 0.32);
  return true;
}
function wipeout(a, way) {
  tumble = { a, way, t: 0 }; M.place(_v, P.u, P.d, 0.5); burst(_v, WHITE, 18, 9, 0.4); P.recent = null; ch = null;
  if (shield) { shield = false; P.safe = 1.5; P.stun = 0.45; pop(t('shielded')); music.sfx('grow'); return; }
  bumps++; chain = 0; chainColor = -1; energy = max(0, energy - 12); P.stun = 1; P.safe = 1.9; P.v = 5; P.boost = 0; G.shake = 0.6; buzz(70);
  pop(t('wipeout')); music.sfx('bump');
}
const buzz = ms => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch { /* not allowed */ } };

// ---------- one physics step ----------
function step(dt) {
  G.time += dt;
  if (G.mode === 'surf') surf(dt); else if (G.mode === 'gulp') gulp(dt); else if (G.mode === 'leap') leap(dt); else if (G.mode === 'fly') flight(dt);
}
function surf(dt) {
  if (G.hold > 0) { G.hold -= dt; const n = max(0, ceil(G.hold / 0.9)); if (n < G.count) { G.count = n; pop(n ? String(n) : t('raceGo')); music.sfx('wind', n ? 3 - n : 4); } return; }
  const nearEnd = clamp((P.d - (M.LEN - 75)) / 25, 0, 1);
  if (nearEnd > 0 && onto() && !G.flick) { G.flick = true; G.armed = null; ribbonOff(); arm(0.4); }      // between laps he goes for the jump by himself, and a flick still adds to it
  if (nearEnd > 0) { if (!G.flick) { G.flick = true; G.armed = null; const e = $('flick'); $('flickT').textContent = t(TOUCH ? 'flick' : 'flickKey'); e.classList.add('show'); music.sfx('ready'); ribbonOff(); } if (G.armed === null) dt *= lerp(1, 0.36, nearEnd); } else G.flick = false;
  const s = P.stun > 0 ? 0 : steer * (1 - nearEnd), top = 17 + 8 * P.d / M.LEN;
  P.stun = max(0, P.stun - dt); P.safe = max(0, P.safe - dt); P.boost *= exp(-dt * 0.7);
  if (G.drop) P.v += (26 - P.v) * DRAG * dt; else if (nearEnd && G.armed !== null) {                                   // the run-up: faster and faster, all the way to the lip
    const w = power(); P.v = max(P.v, min(45 + 55 * w, P.v + (14 + 80 * w) * dt));
    if (random() < dt * (20 + 70 * w)) { M.place(_v, P.u + (random() - 0.5) * 1.2, P.d - 0.8, 0.3); burst(_v, C3[floor(random() * 3)], 1, 3, 0.35); }
  } else P.v += ((P.stun > 0 ? 7 : top * (1 - 0.1 * abs(s)) + P.boost) - P.v) * ease(1.7, dt);
  const pipe = WORLDS[at].pipe, th = pipe ? M.wallTilt(P.u) : 0;                       // on a wall, vu is his speed along its surface, and letting go lets him slide back down
  P.vu += (s * (pipe ? 17 : 13.5) * (P.air ? tw.todo.length ? 0.3 : 0.55 : 1) - (P.air ? 0 : sin(th) * 11 * (1 - abs(s))) - nearEnd * P.u * 1.5 - P.vu) * ease(P.air ? 3 : pipe && !nearEnd ? 6 : 8, dt);
  if (nearEnd) ch = null;
  if (ch) { ch.t += dt; const q = floor(wound() * 4); if (q > ch.q) { ch.q = q; music.sfx('wind', q); if (q === 4) buzz(30); } }
  if (P.recent && (P.recent.t -= dt) <= 0) P.recent = null;
  P.kick = max(0, P.kick - dt * 3.2);
  if (!G.told && P.d > 95 && done('trick-ollie') < 3) { G.told = true; hint(t(TOUCH ? 'trick-ollie-hint' : 'trick-ollie-keys'), 6500); }
  if (!P.air && !G.toldFlip && P.d > 95 && !grinds.length && SPINS.every(knows) && SPINS.reduce((n, id) => n + done(id), 0) < 2 && (rampList.some(r => r.d > P.d + 25 && r.d < P.d + 60) || pipes.some(q => q.lip > P.d + 25 && q.lip < P.d + 60))) { G.toldFlip = true; hint(t(TOUCH ? 'spin-hint' : 'spin-keys'), 6500); }
  if (!G.toldRail && done('trick-grind') < 3 && grinds.some(g => g.first && g.d > P.d + 24 && g.d < P.d + 50)) { G.toldRail = G.told = true; hint(t(TOUCH ? 'grind-hint' : 'grind-keys'), 5500); }
  if (!P.air && !G.toldFlip && P.d > 130 && done('trick-ollie') >= 3 && FLIPS.reduce((n, id) => n + done(id), 0) < 2 && rampList.some(r => r.d > P.d + 25 && r.d < P.d + 60)) { G.toldFlip = true; hint(t(TOUCH ? 'flip-hint' : 'flip-keys'), 6500); }
  if (P.grind) { /* the rail steers */ } else if (P.pipe) { P.u = P.pipe * M.pipeU((P.airT + dt) / P.pipeT); P.vu = -P.pipe * 5; }
  else {
    P.u += P.vu * (P.air ? 1 : cos(th)) * dt; const edge = M.HALF - (pipe ? M.LIP : 0.9);
    if (abs(P.u) > edge) { const side = sign(P.u); P.u = side * edge; if (pipe && !P.air && P.vu * side > 5 && P.stun <= 0 && P.d < M.LEN - 112) offLip(side, P.vu * side); else P.vu *= 0.2; }
    if (!P.air) P.low = min(P.low, M.wall(P.u));
  }
  { const x = P.airT / P.pipeT; P.tilt = lerp(P.tilt, P.pipe ? P.pipe * 1.15 * (0.3 + 0.7 * min(1, abs(2 * x - 1))) : P.air ? 0 : th, ease(P.air && !P.pipe ? 3 : 14, dt)); }
  P.d += P.v * dt;
  const f = floorAt(P.u, P.d);
  if (P.grind) grinding(dt, s);
  else if (!P.air) {
    const ball = P.gvy - GRAV * dt, need = (f - P.y) / dt;
    if (ball - need > 3 && !nearEnd) { P.air = true; P.vy = min(P.gvy, P.v * 0.5) + 1.6; P.spun = 0; P.airT = 0; music.air(true); if (rampAt(P.u, P.d - 1.5) > 0 && (ch || P.recent)) { const k = spend(); P.vy += lift('ramp', k); popped(k); } else music.sfx('jump'); P.y += P.vy * dt; }
    else { P.gvy = clamp(need, -30, P.v * 0.5); P.y = f; }
  } else {
    P.airT += dt; P.vy -= GRAV * dt; P.y += P.vy * dt; turnFlips(dt);
    if (P.hold && (abs(s) < 0.3 || sign(s) !== P.pipe)) P.hold = false;             // holding on up the wall and over the lip isn't asking for a spin
    if (tw.todo.length) { /* turning already */ } else if (abs(s) > 0.3 && !P.hold) { const q = s * 8.5 * dt; P.spin += q; P.spun += q; } else settle(dt);
    if (grinds.length && !nearEnd && catchRail(dt)) { /* on a rail */ }
    else if (P.y <= f) {
      P.air = false; P.big = 0; P.y = f; P.gvy = -5; P.hold = false; P.combo = 0; P.left = null; if (P.pipe) { P.vu = -P.pipe * 11; P.pipe = 0; } P.low = M.wall(P.u); P.crouch = 1; music.air(false); music.sfx('land');
      M.place(_v, P.u, P.d, 0.2); burst(_v, C3[2], 10, 6, 0.28);
      if (G.drop) touchRiver();
      const ok = touchdown(nearEnd > 0);
      if (ok && P.recent?.wait && !nearEnd) hop(P.recent.k);
    }
  }
  if (!P.air) settle(dt);
  // the black hole drifts along at almost your speed; bumps let it catch up
  let inFlow = false;
  if (!P.air && !P.grind && !nearEnd) for (const f of flows) if (P.d > f.d && P.d < f.d + f.len) { const c = flowU(f, P.d); if (abs(P.u - c) < 2.1) { inFlow = true; P.boost = min(9, P.boost + 16 * dt); P.vu += (c - P.u) * 5 * dt; } }
  if (inFlow && !G.flow) music.sfx('flow'); G.flow = inFlow;
  gap = min(42, gap + (P.v - top * 0.93) * dt); if (nearEnd) gap = max(gap, 14);
  if (gap <= 0 && P.grind) gap = 0.1;
  if (gap <= 0) { P.pipe = P.tilt = 0; G.mode = 'gulp'; G.t = 0; energy = max(0, energy - 20); bumps++; chain = 0; pop(t('eaten')); music.sfx('gulp'); ribbonOff(); return; }
  // touch things
  const reach = magnet ? 4.2 : 1.75, bu = P.u - sin(P.tilt), by = P.y + cos(P.tilt), lim = pipe ? 14 : 8.4;      // bu, by: his middle, which leans off a wall
  while (first < items.length && items[first].d < P.d - 12) first++;
  for (let i = first; i < items.length; i++) {
    const o = items[i]; if (o.d > P.d + 6) break; if (o.gone) continue; if (o.high && abs(M.height(o.u, o.d) + o.up - by) > 1.35) continue;      // out of reach from the river below a rail
    if (o.sway) o.u = clamp(o.u0 + sin(G.time * 1.25 + o.phase) * o.sway, -lim, lim);
    const dd = o.d - P.d, du = o.u - bu, dy = M.height(o.u, o.d) + o.up - by;
    if (o.type === 'jelly') { if (!o.cd && hypot(dd, du) < 2.1 && dy < 1.7 && dy > (WORLDS[at].io ? -5 : -1.7) && (P.vy * P.air < 4 || P.recent)) bounce(o); }
    else if (o.type === 'planet' || o.type === 'rock') {
      const R = (o.type === 'rock' ? o.s : RADIUS[o.kind]) + 0.55, ok = o.type === 'planet' && energy >= NEED[o.kind];
      if (hypot(dd, du) < R + (ok ? 0.5 : -0.1) && dy > (o.type === 'rock' ? -o.s - 0.7 : -R - 1)) { if (ok) take(o); else if (!P.safe) bump(o, o.type === 'planet'); }
    } else if (abs(dd) < 1.4 + (magnet ? 1.5 : 0) && abs(du) < reach && abs(dy) < reach + 0.4) take(o);
  }
  if (P.d >= M.LEN - 0.5) takeOff();
}
function touchdown(soft) { const n = floor(abs(P.spun) / (PI * 2) + 0.2); if (n > 0) { gain(5 * n); quest('spin', n); pop(t('spin', n)); P.boost = 4; } P.spun = 0; return landFlips(soft); }
function settle(dt) { const n = round(P.spin / PI) * PI; P.spin += (n - P.spin) * ease(9, dt); }
function gulp(dt) {                                                  // swallowed, a dizzy moment, then spat out further on
  G.t += dt; gap = lerp(gap, -4, ease(5, dt)); P.spin += dt * 14; P.d += 3 * dt; P.y = floorAt(P.u, P.d) + 1;
  if (G.t > 1.15) { P.d = min(M.LEN - 80, P.d + 16); P.u = 0; P.vu = 0; P.low = 0; P.v = 24; P.y = floorAt(0, P.d) + 0.6; P.vy = 7; P.gvy = 0; P.air = true; P.airT = 0; P.spun = 0; P.safe = 2; gap = 40; G.mode = 'surf'; music.sfx('jump'); music.air(true); wakePts = []; }
}
// The flick winds up the jump: time picks up again at once, he tucks and races for the lip.
// q: how strong the flick was, 0 to 1. A long flick can still add to it after it has begun.
const power = () => 0.45 * (G.armed ?? 0) + 0.55 * min(1, energy / GOAL);     // swipe and energy together, 0 to 1
function arm(q) {
  if (!G.flick) return;
  if (G.armed !== null) { G.armed = max(G.armed, q); return; }
  G.armed = q; P.stun = 0; P.boost = 5; P.v += 7 + 14 * power(); G.shake = 0.12 + 0.2 * power(); $('flick').classList.remove('show'); music.sfx('charge', power()); buzz(25);
  M.place(_v, P.u, P.d, 0.4); burst(_v, WHITE, 16, 8, 0.35);
}
// Off the lip: a real jump, thrown upwards by the curl, with a full spin and a grab on the way up.
function takeOff() {
  const a = floorAt(P.u, P.d - 0.4), b = floorAt(P.u, P.d);
  if (G.trip && !onto()) G.trip.over = true;                         // the last lip is the finish line
  noFlips(); tumble = null; P.grind = null; music.grind(0); G.mode = 'leap'; G.t = 0; $('hint').classList.remove('show'); $('flick').classList.remove('show'); screen('fly'); ribbonOff();
  P.air = true; P.x = M.curve(P.d) + P.u; P.vx = P.vu + M.curveSlope(P.d) * P.v; P.vy = P.vy0 = max(13, min(17, (b - a) / 0.4 * P.v)) + 8 * power(); P.hang = lerp(0.46, 0.36, power()); P.spin = 0; P.stun = 0;
  { const h = P.hang, vy = P.vy - 17 * h; gate.position.set(P.x + P.vx * 0.4 * h, P.y + P.vy * h - 8.5 * h * h + 1, -(P.d + P.v * 0.4 * h) - 1); gate.lookAt(_w.set(P.vx * 0.4, vy, -P.v * 0.4).add(gate.position)); gate.scale.setScalar(0.001); }
  music.air(true); music.sfx('jump'); music.sfx('gale', { hang: P.hang, len: P.hang + 2.2 + min(energy / GOAL, 1) * 3.1 }); buzz(35); burst(_v.set(P.x, P.y + 0.3, -P.d), C3[2], 24, 9, 0.35);
}
function leap(dt) {
  G.t += dt; P.vy -= 17 * dt; P.y += P.vy * dt; P.d += P.v * 0.4 * dt; P.x += P.vx * 0.4 * dt;             // the curl turns speed into height
  const k = clamp((G.t - 0.05) / (P.hang - 0.05), 0, 1); P.spin = PI * 2 * k * k * (3 - 2 * k);
  if (G.t >= P.hang) { P.spin = 0; white = 0.3 + 0.25 * power(); G.shake = 0.14; launch(G.armed ?? 0); }              // one spin, and the warp lights while he is still rising
}
function launch(q) {
  $('flick').classList.remove('show'); G.flick = false; screen('fly'); if (onto()) { hopOn(); return; }
  const ly = round(energy * LY * (1 + 0.1 * q));
  fly = { ly, reach: ly >= GOAL * LY, t: 0, T: 2.8 + min(ly / (GOAL * LY), 1) * 3.85, from: new THREE.Vector3(P.x, P.y, -P.d), at: 0, gone: 0, puffs: 0, dir: new THREE.Vector3(P.vx * 0.4, P.vy, -P.v * 0.4), off: new THREE.Vector3() };
  G.mode = 'fly'; P.air = true; $('dist').hidden = false; music.air(false); music.sfx('ring'); music.sfx('warp', fly.T); buzz(60); ribbonOff();
  quest('far', ly); if (fly.reach) quest('warp'); if (!bumps) quest('clean');
}
const flightPos = (v, ly) => v.set(fly.from.x, fly.from.y + ly * SPAN * 0.18, fly.from.z - ly * SPAN);
function flight(dt) {
  fly.t += dt; if (fly.hop) { hopping(dt); return; }
  // he keeps the jump's own speed while the warp gathers underneath it, so one runs into the other
  const carry = 0.45 * (1 - exp(-fly.t / 0.45)) * (1 - smooth((fly.t - 0.6) / 1.6)), soft = 0.3, lag = soft * (1 - exp(-fly.t / soft)); fly.off.copy(fly.dir).multiplyScalar(carry);
  const k = clamp((fly.t - lag) / (fly.T - soft), 0, 1), e = 1 - (1 - k) ** 2.4, goal = min(fly.ly, GOAL * LY);
  fly.speed = (goal * e - fly.at) / dt; fly.at = goal * e; fly.gone = fly.at * SPAN;
  $('distN').textContent = round(fly.ly * e);
  if (k >= 1 && !fly.done) {
    fly.done = true; const won = fly.reach; if (won) { flash(); music.sfx('arrive'); } else music.sfx('drift');
    bank(); if (G.trip) endLap(fly.ly); if (!locked()) me().best = max(me().best, fly.ly); save.best = max(save.best, fly.ly);
    if (won && at + 1 === save.open && at + 1 < WORLDS.length) { save.open++; fly.fresh = true; }
    addPower(fly.ly); store();
    setTimeout(() => { if (G.mode === 'fly') showCard(won); }, won ? 1500 : 1000);
  }
}
// The pickups go to the galaxy they were found in; on a journey, whatever this lap has added.
function bank() { const had = G.trip?.had || [0, 0, 0]; counts.forEach((n, i) => { me().dust[i] += n - had[i]; }); if (G.trip) G.trip.had = counts.slice(); }

// ---------- Cosmic Journey ----------
// Every open galaxy in one go, each at the size you have grown it to, as the laps of one long race against
// the clock. He leaps off the end of a lap, bursts through a short warp and drops out of the sky onto the next.
const DRAG = 0.5, LAND = 26;                                         // how the drop slows down, and how far along the slope it lands
const onto = () => !!G.trip && G.trip.lap < G.trip.n - 1;            // is there another lap after this one?
const clock = s => { const n = floor(s * 10 + 1e-6); return `${floor(n / 600)}:${String(floor(n / 10) % 60).padStart(2, '0')}.${n % 10}`; };
function journey() {
  if (save.open < 2 || party.race) return;
  const from = G.trip?.from ?? at, trip = { n: save.open, lap: 0, time: 0, ly: 0, had: [0, 0, 0], laps: [], from, over: false, seed: random() * 1e9 | 0 };
  const go = () => { $('journey').classList.remove('busy'); warmUp(trip.n); G.trip = trip; travel(0); start(trip.seed, trip); };
  music.unlock(); if (skies.slice(0, trip.n).filter(s => s?.warm).length === trip.n) go(); else { $('journey').classList.add('busy'); setTimeout(go, 50); }      // let the button show it was pressed
}
// Everything big is built, and drawn once in the real light, before he sets off, so no lap has to wait for it.
function warmUp(n) {
  for (let i = 0; i < n; i++) if (!skies[i]?.warm) {
    M.setWorld(i); skies[i] ||= M.buildSky(); holes[i] ||= M.buildHole(); skies[i].warm = true;
    const all = [], here = scene.children.filter(o => o.visible && !o.isLight), s = new THREE.Group(); here.forEach(o => { o.visible = false; });
    const map = galaxy.material.map; galaxy.material.map = M.galaxyTex[i]; galaxy.visible = true; skies[i].visible = holes[i].visible = true;
    s.add(skies[i], holes[i], ...[M.rampGeo[i], ...kit(WORLDS[i])].map(g => new THREE.InstancedMesh(g, M.SOLID, 1))); scene.add(s);
    s.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; all.push(o); } }); renderer.render(scene, camera);
    all.forEach(o => { o.frustumCulled = true; }); scene.remove(s); here.forEach(o => { o.visible = true; }); galaxy.material.map = map; if (sky === skies[i]) scene.add(sky, hole);
  }
}
function endLap(ly) { const T = G.trip; T.laps.push({ at, t: T.time - T.laps.reduce((a, l) => a + l.t, 0), ly }); T.ly += ly; }
function tripClock(dt) {
  const T = G.trip; if (!T.over && G.mode !== 'card') T.time += dt;
  const s = clock(T.time); if (T.shown !== s) { T.shown = s; $('lapT').textContent = s; $('lapN').textContent = `${T.lap + 1}/${T.n}`; }
}
// Off the lip and into the warp: he gathers speed all the way to the big ring at the end of it.
function hopOn() {
  const ly = round(energy * LY * (1 + 0.1 * (G.armed ?? 0))), full = energy >= GOAL;
  bank(); endLap(ly); me().best = max(me().best, ly); save.best = max(save.best, ly); quest('far', ly); if (full) quest('warp'); addPower(ly); store();
  fly = { hop: true, ly, reach: true, t: 0, T: 1.75 - 0.25 * power(), from: new THREE.Vector3(P.x, P.y, -P.d), at: 0, gone: 0, puffs: 0, dir: new THREE.Vector3(P.vx * 0.4, P.vy, -P.v * 0.4), off: new THREE.Vector3() };
  G.mode = 'fly'; P.air = true; music.sfx('ring'); music.sfx('warp', fly.T); buzz(60); ribbonOff();
}
function hopping(dt) {
  const k = min(1, fly.t / fly.T), goal = GOAL * LY, e = 0.16 * k + 0.84 * k ** 2.6;
  fly.off.copy(fly.dir).multiplyScalar(0.45 * (1 - exp(-fly.t / 0.45)));
  fly.speed = (goal * e - fly.at) / dt; fly.at = goal * e; fly.gone = fly.at * SPAN;
  if (k >= 1) fly.through = true;                                    // the swap waits until this frame has been drawn, so it can melt into the next world
}
let melt = 0;
function nextLap() {
  const T = G.trip, g = $('game'), m = $('melt'); if (!T) { fly = null; return; }
  m.width = g.clientWidth; m.height = g.clientHeight; m.getContext('2d').drawImage(g, 0, 0, m.width, m.height); melt = 1; m.style.opacity = 1;
  const was = ollie.root.position.clone(), friends = moons; moons = []; T.lap++; energy = 0; stage = 0; chain = 0; chainColor = -1;
  travel(T.lap, true); layOut(T.seed + T.lap * 7919); moons = friends; ticks();
  // fly the drop once to find where it has to begin
  const air = 3.1, up = 5, path = []; let v = 54, d = 0; for (let s = 0; s < air; s += 1 / 60) { path.push([s, d]); d += v / 60; v += (26 - v) * DRAG / 60; }
  const d0 = LAND - d, y0 = floorAt(0, LAND) + GRAV / 2 * air * air - up * air;
  Object.assign(P, { u: 0, d: d0, y: y0, v: 54, vu: 0, vy: up, air: true, airT: 0, spin: 0, spun: 0, stun: 0, safe: 0.5, lean: 0, crouch: 0, boost: 0, gvy: -5, pipe: 0, tilt: 0, low: 0, big: 1, hold: false, grind: null, slide: 0, combo: 0, left: null, kick: 0, recent: null });
  // a ribbon of stars to follow down
  for (let s = 0.75, i = 0; s < air - 0.25; s += 0.13, i++) { const q = path[floor(s * 60)][1] + d0, u = sin(s * 3.1 + T.lap) * 2.6 * smooth((s - 0.6) / 0.8); items.push({ type: i % 5 === 4 ? 'wisp' : 'star', c: floor(i / 6) % 3, u, u0: u, d: q, up: y0 + up * s - GRAV / 2 * s * s + 1 - M.height(u, q), phase: 0 }); }
  items.sort((x, y) => x.d - y.d); first = 0;
  noFlips(); tumble = null; ch = null; G.drop = true; G.flick = false; G.armed = null; G.flow = false; gap = 42; wakePts = []; fly = null; G.mode = 'surf'; screen('surf');
  // carry the camera and everything flying with him across, so only the world around them changes
  const move = new THREE.Vector3(M.curve(d0), y0, -d0).sub(was); ollie.root.position.add(move); view.p.add(move); view.l.add(move); view.last = ollie.root.position.z; view.lastY = ollie.root.position.y; view.mode = 'surf'; view.blend = 1;
  for (const o of moons) o.mesh.position.add(move); for (const b of parts) if (b.life > 0) b.p.add(move);
  const held = [...downs].pop(); if (held) { const [, x, y] = held[1].trail.at(-1); rib.id = held[0]; rib.x = x; rib.y = y; rib.k = 0; rib.trail = [[performance.now(), y]]; $('ribbon').classList.add('on'); drawRibbon(); }      // a thumb still on the glass carries on steering
  pop(t(WORLDS[at].name));
}
function touchRiver() {                                              // and down: a big splash, and away
  G.drop = false; G.shake = 0.45; P.boost = 6; music.sfx('thud'); music.sfx('splash'); buzz(50); M.place(_v, P.u, P.d, 0.3); for (const c of C3) burst(_v, c, 14, 12, 0.42); shock(_v, _w.set(0, 1, 0).clone());
}
function tripCard(T, next) {
  // times only compare on the same slopes, so growing one starts a new record
  const key = save.w.slice(0, T.n).map(w => w.level).join(), old = save.trip?.key === key ? save.trip.time : 0, best = !old || T.time < old;
  if (!T.kept) { T.kept = true; T.best = best; T.old = old; if (best) { save.trip = { key, time: floor(T.time * 10 + 1e-6) / 10 }; store(); } }
  $('overP').textContent = `${T.ly} ${t('ly')} · ${T.best ? t('tripBest') : t('tripOld', clock(T.old))}` + (next ? '\n' + t('openedP', t(WORLDS[at + 1].name)) : '');
  const ul = $('overR'); ul.textContent = '';
  for (const l of T.laps) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = t(WORLDS[l.at].name); b.textContent = clock(l.t); li.append(a, b); ul.append(li); }
}

let white = 0; const flash = () => { white = 1; };

// ---------- cards ----------
function questRows(ul) {
  ul.textContent = '';
  for (const q of save.quests) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), g = goalOf(q); a.textContent = t('q_' + q.id, g); b.textContent = `${q.n} / ${g}`; if (q.n >= g) li.className = 'done'; li.append(a, b); ul.append(li); }
}
function powerRow(label, bar) { label.textContent = `${t('power')}: ${t(powerName())}${save.powers ? ` · ${t('ready')}` : ''}`; bar.style.width = (save.powers ? 100 : save.bank / POWER_AT * 100) + '%'; }
// ---------- growing the slope ----------
// g: which galaxy's. In a room the host grows the one picked for the race, which needn't be the one on screen.
const canGrow = g => { const w = save.w[g], n = WORLDS[g].levels[w.level]; return g < save.open && !!n && n.cost.every((c, i) => w.dust[i] >= c); };
function drawGrow() { fillGrow('growA', at); fillGrow('growB', growing()); }
const growing = () => party?.race ? party.pick.g : at;                // after a race with friends, the results card is about the next one
function fillGrow(id, g) {
  const w = save.w[g], n = WORLDS[g].levels[w.level], own = g ? '_' + (g + 1) : '', shut = g >= save.open;
  {
    const e = $(id), b = e.querySelector('button'); e.querySelector('b').textContent = t('slope', w.level); e.querySelector('small').textContent = shut ? t('unlock', t(WORLDS[g - 1].name)) : n ? t('up' + (w.level + 1) + own) : t('maxed');
    b.hidden = !n || shut; b.disabled = !canGrow(g); if (n) e.querySelector('.cost').innerHTML = n.cost.map((c, i) => `<span class="c${i}${w.dust[i] >= c ? ' ok' : ''}"><i></i>${min(w.dust[i], c)}/${c}</span>`).join('');
  }
}
function grow(g) {
  if (!canGrow(g)) return; const w = save.w[g];
  WORLDS[g].levels[w.level].cost.forEach((c, i) => { w.dust[i] -= c; }); w.level++; store();
  music.unlock(); music.sfx('quest'); pop(t('grown')); drawGrow(); party.grown(g); if (g !== at || party.race) return;      // a race keeps the slope it began with; the next one gets the new one
  buildSlope(); if (G.mode === 'title') toTitle(); else clearItems();
}
$('growA').querySelector('button').onclick = e => { e.currentTarget.blur(); grow(at); }; $('growB').querySelector('button').onclick = e => { e.currentTarget.blur(); grow(growing()); };
function drawTitle() {
  drawGrow(); ticks(); $('gName').textContent = t(WORLDS[at].name); $('gNum').textContent = t('galaxyN', at + 1) + (locked() ? '' : ' · ' + t('slope', me().level));
  $('prevG').disabled = at === 0; $('nextG').disabled = at === WORLDS.length - 1; $('go').disabled = locked(); $('go').firstChild.textContent = t(locked() ? 'locked' : 'go'); $('journey').disabled = save.open < 2; $('journeyL').hidden = save.open > 1;
  freshQuests(); questRows($('quests')); powerRow($('powerL'), $('powerF')); }
function showCard(won) {
  G.mode = 'card'; screen('card-up'); $('over').hidden = false; $('dist').hidden = true;
  const trip = G.trip; $('overU').hidden = !!trip;
  $('overT').textContent = t(trip ? 'tripDone' : won ? 'arrived' : 'close'); $('overN').textContent = trip ? clock(trip.time) : fly.ly;
  const next = won && at + 1 < WORLDS.length && (!trip || fly.fresh); $('onward').hidden = !next; if (next) $('onward').firstChild.textContent = t('onward', t(WORLDS[at + 1].name)); $('again').classList.toggle('plain', next);
  $('overP').textContent = next ? t('openedP', t(WORLDS[at + 1].name)) : won ? t('arrivedP') : t('need', ceil(GOAL * LY - fly.ly - 1e-6)) + (save.runs < 4 ? '. ' + t('closeP') : '');
  $('overC').innerHTML = counts.map((n, i) => `<span class="c${i}"><i></i><b>${n}</b></span>`).join('');
  $('toTitle').textContent = t(party.race ? 'toRoom' : 'galaxies'); $('again').firstChild.textContent = t('again'); $('again').disabled = false;
  if (party.race) { $('onward').hidden = true; $('again').classList.remove('plain'); if (!fly.fresh) $('overP').textContent = won ? '' : t('need', ceil(GOAL * LY - fly.ly - 1e-6)); party.finish(fly.ly); }
  if (trip) tripCard(trip, next);
  drawGrow(); questRows($('overQ')); powerRow($('overL'), $('overF')); music.calm();
}
function pause(on) { if (on && G.mode !== 'surf') return; ch = null; tap.t = -1e9; downs.clear(); G.paused = on; $('pauseCard').hidden = !on; music.pause(on); music.grind(0); ribbonOff(); }

// ---------- controls ----------
// The ribbon: put a thumb down anywhere and slide. The middle follows if you overshoot,
// so changing direction always answers at once.
const REACH = 62, rib = { id: null, x: 0, y: 0, k: 0, trail: [] }, keys = new Set();
$('bands').innerHTML = M.RAINBOW.map(c => `<path stroke="#${c.toString(16).padStart(6, '0')}"/>`).join('');
function drawRibbon() {
  const x = rib.k * REACH;
  $('ribbon').style.transform = `translate(${rib.x - 120}px, ${rib.y - 50}px)`;
  $('knob').setAttribute('cx', x);
  [...$('bands').children].forEach((p, i) => { const o = (i - 2.5) * 5, b = -abs(rib.k) * 13; p.setAttribute('d', `M-88 ${o} Q${(x - 88) / 2} ${o + b} ${x} ${o} Q${(x + 88) / 2} ${o - b} 88 ${o}`); });
}
function ribbonOff() { rib.k = 0; $('ribbon').classList.remove('on'); if (G.mode !== 'surf' || G.paused) rib.id = null; }
const cv = $('game'), downs = new Map(); let tap = { t: -1e9, x: 0, y: 0 };
cv.addEventListener('pointerdown', e => {
  if (G.mode !== 'surf' || G.paused) return;
  // a second tap soon after a quick one, with either thumb, is the ollie
  downs.set(e.pointerId, { t: e.timeStamp, x: e.clientX, y: e.clientY, trail: [[e.timeStamp, e.clientX, e.clientY]], now: 0, main: 0, at: -1e9 });
  if (e.timeStamp - tap.t < 320 && hypot(e.clientX - tap.x, e.clientY - tap.y) < 120) { charge(e.pointerId); tap.t = -1e9; }
  if (rib.id !== null) { try { cv.setPointerCapture(e.pointerId); } catch { /* already lifted */ } return; }
  rib.id = e.pointerId; rib.x = e.clientX; rib.y = e.clientY; rib.k = 0; rib.trail = [[e.timeStamp, e.clientY]];
  try { cv.setPointerCapture(e.pointerId); } catch { /* already lifted */ }
  if (!G.flick) { $('ribbon').classList.add('on'); drawRibbon(); }
});
// Quick up and down strokes, from any thumb, even the one that is steering. A thumb that stays on the
// glass has to come back between strokes; that return isn't counted as a swipe the other way.
function swipes(e) {
  const d = downs.get(e.pointerId); if (!d || G.flick) return;
  const tr = d.trail; tr.push([e.timeStamp, e.clientX, e.clientY]); while (tr.length > 2 && e.timeStamp - tr[0][0] > 90) tr.shift();
  const dx = e.clientX - tr[0][1], dy = tr[0][2] - e.clientY, sp = abs(dy) / max(8, e.timeStamp - tr[0][0]) * 1000, way = sign(dy);
  // sideways ones only count in the air, and have to be brisker, as the same thumb steers
  const wx = sign(dx) * 2, sx = abs(dx) / max(8, e.timeStamp - tr[0][0]) * 1000;
  if (d.nowX && (wx !== d.nowX ? abs(dx) > 6 : abs(dx) < 4)) d.nowX = 0;
  if (P.air && d.nowX !== wx && abs(dx) >= 24 && sx >= 400 && abs(dx) > abs(dy) * 1.4) { d.nowX = wx; tr.splice(0, tr.length - 1); if (!d.mainX || wx === d.mainX || e.timeStamp - d.atX >= 450) { d.mainX = wx; d.atX = e.timeStamp; stroke(wx); } return; }
  if (d.now && (way !== d.now ? abs(dy) > 5 : abs(dy) < 4)) d.now = 0;
  if (d.now === way || abs(dy) < 22 || sp < 300 || abs(dy) < abs(dx) * 1.15) return;
  d.now = way; tr.splice(0, tr.length - 1);
  if (d.main && way !== d.main && e.timeStamp - d.at < 450) return;
  d.main = way; d.at = e.timeStamp; stroke(way);
}
cv.addEventListener('pointermove', e => {
  swipes(e);
  if (e.pointerId !== rib.id) return;
  rib.trail.push([e.timeStamp, e.clientY]); while (rib.trail.length > 2 && e.timeStamp - rib.trail[0][0] > 110) rib.trail.shift();
  if (G.flick) {
    const [t0, y0] = rib.trail[0], up = y0 - e.clientY, sp = up / max(8, e.timeStamp - t0) * 1000;
    if (up > 24 && sp > 380) { arm(clamp((sp - 380) / 1500, 0, 1)); }
    return;
  }
  let dx = e.clientX - rib.x; if (abs(dx) > REACH) { rib.x += dx - sign(dx) * REACH; dx = sign(dx) * REACH; }
  rib.k = dx / REACH; drawRibbon();
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => {
  const d = downs.get(e.pointerId); downs.delete(e.pointerId);
  if (ch?.id === e.pointerId) { if (n === 'pointerup') release(); else ch = null; }
  else if (d && n === 'pointerup' && e.timeStamp - d.t < 240 && hypot(e.clientX - d.x, e.clientY - d.y) < 26) tap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  if (e.pointerId === rib.id) { rib.id = null; ribbonOff(); } });
addEventListener('keydown', e => {
  if (e.target.closest?.('input') || ((party.open || account?.open) && G.mode === 'title')) return;
  if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return;
  keys.add(e.code);
  if (e.repeat) return;
  const way = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 }[e.code] || 0;
  if (way && G.mode === 'surf' && !G.paused && !G.flick && (P.air || way < 0)) { e.preventDefault(); stroke(way); return; }
  const flat = { ArrowRight: 2, KeyD: 2, ArrowLeft: -2, KeyA: -2 }[e.code]; if (flat && P.air) stroke(flat);
  if (['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(e.code)) {
    e.preventDefault();
    if (G.mode === 'title' || G.mode === 'card') primary(); else if (G.paused) pause(false); else if (G.mode === 'surf' && G.flick) arm(0.7); else { charge('key'); if (ch) ch.code = e.code; if (way) stroke(way); }
  }
  if (e.code === 'Escape' || e.code === 'KeyP') pause(!G.paused);
});
addEventListener('keyup', e => { keys.delete(e.code); if (ch?.id === 'key' && ch.code === e.code) release(); }); addEventListener('blur', () => { keys.clear(); ch = null; });
let padA = false, padV = 0, padH = 0;
function readSteer(dt) {
  const k = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  let want = rib.id !== null && !G.flick ? rib.k * RIBBON : k;
  const pad = [...(navigator.getGamepads?.() || [])].find(p => p);
  if (pad) {
    const x = pad.axes[0] || 0; if (abs(x) > 0.15) want = x; if (pad.buttons[14]?.pressed) want = -1; if (pad.buttons[15]?.pressed) want = 1;
    const a = !!pad.buttons[0]?.pressed; if (a && !padA) { if (G.mode === 'title' || G.mode === 'card') primary(); else if (G.flick) arm(0.7); else charge('pad'); } if (!a && ch?.id === 'pad') release(); padA = a;
    const v = pad.buttons[12]?.pressed || pad.axes[1] < -0.6 ? 1 : pad.buttons[13]?.pressed || pad.axes[1] > 0.6 ? -1 : 0; if (v && v !== padV) stroke(v); padV = v;
    const h = abs(want) > 0.7 ? sign(want) * 2 : abs(want) < 0.35 ? 0 : padH; if (h && h !== padH && P.air) stroke(h); padH = h;
  }
  steer += (want - steer) * ease(rib.id !== null ? 24 : 11, dt);
}
$('go').onclick = () => { document.activeElement.blur(); start(); }; $('again').onclick = () => { document.activeElement.blur(); if (party.race) party.go(); else if (G.trip) journey(); else start(); };
$('journey').onclick = () => { document.activeElement.blur(); journey(); };
// The next galaxy: a flash of starlight, and you're already surfing it.
function onward() { white = 1; const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); travel(at + 1); start(); }
const primary = () => party.open || account?.open ? 0 : party.race ? party.go() : G.mode === 'card' && fly?.fresh ? onward() : G.mode === 'card' && G.trip ? journey() : start();
$('onward').onclick = () => { document.activeElement.blur(); onward(); };
const toRoom = () => { G.paused = false; $('pauseCard').hidden = true; music.pause(false); music.calm(); music.air(false); $('over').hidden = true; party.toRoom(); travel(at); toTitle(); };
$('toTitle').onclick = () => { document.activeElement.blur(); if (party.race) { toRoom(); return; } music.calm(); home(); };
const home = () => { if (G.trip) { const back = G.trip.from; G.trip = null; travel(back); } toTitle(); };      // a journey ends where it was started from
const look = k => { if (WORLDS[at + k]) { travel(at + k); toTitle(); } };
$('prevG').onclick = () => look(-1); $('nextG').onclick = () => look(1);
$('pause').onclick = () => { $('pause').blur(); pause(true); }; $('resume').onclick = () => pause(false);
$('quit').onclick = () => { if (party.race) { toRoom(); return; } pause(false); music.calm(); music.air(false); home(); };
$('lang').onclick = () => { nextLang(); drawTitle(); account.draw(); };
$('sound').onclick = () => { music.unlock(); $('sound').classList.toggle('muted', music.mute()); };
$('sound').classList.toggle('muted', music.muted);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); music.sleep(true); } else music.sleep(false); });

// ---------- how Ollie moves ----------
// Work out the pose he is heading for, ease towards it, then add the small things that never
// stop: breathing, bobbing with the swell, arms finding their balance.
const pose_ = M.POSES.hello.slice(), want = pose_.slice();
const mix = (p, k) => { for (let i = 0; i < want.length; i++) want[i] += (p[i] - want[i]) * k; };
function move(r, dt, T) {
  const S = M.POSES, c = cos(P.spin), L = P.lean / 0.55 * sign(c || 1), base = p => { for (let i = 0; i < want.length; i++) want[i] = p[i]; };
  let quick = 10, turn = 1.05 * c, beat = T * PI * 2 * music.bpm / 60;                          // (the song's own beat, for dancing)
  G.cheer = max(0, (G.cheer || 0) - dt);
  if (G.mode === 'title') {
    base(S.hello); want[3] += sin(T * 7) * 0.32 * smooth(sin(T * 0.9) + 0.4); want[16] += sin(T * 1.1) * 0.012; want[12] += sin(T * 1.1) * 0.05; want[17] += 0.06 + sin(T * 2.2) * 0.05; turn = 0.45 + sin(T * 0.8) * 0.14; quick = 9;
  } else if (G.mode === 'leap') {
    base(G.t < 0.14 ? S.throwUp : S.grab); quick = G.t < 0.14 ? 34 : 20;
  } else if (G.mode === 'fly' || G.mode === 'card') {
    if (!fly?.done) { base(S.soar); want[0] += sin(T * 9) * 0.1; want[5] += sin(T * 9 + 1) * 0.1; }
    else if (fly.reach) {                                                                // made it: a little victory groove
      const k = sin(beat / 2); base(S.air); want[0] = 0.35 + k * 0.75; want[5] = 0.35 - k * 0.75; want[3] = 0.7; want[8] = 0.7; want[12] = k * 0.2; want[16] = k * 0.035; want[17] = 0.3 + abs(cos(beat / 2)) * 0.35; want[15] = -k * 0.18; turn = -0.2; quick = 14;
    } else { base(S.shrug); want[0] += sin(T * 1.7) * 0.14; want[5] += sin(T * 1.7 + 0.8) * 0.14; want[12] += sin(T * 1.2) * 0.07; turn = -0.2; quick = 4; }
  } else if (P.stun > 0) {                                                                // whoa, whoa: windmilling for balance
    base(S.heel); want[0] = 0.4 + sin(T * 19) * 1.1; want[5] = 0.4 + sin(T * 19 + 2.4) * 1.1; want[1] = want[6] = 0.2; want[12] = sin(T * 15) * 0.3; quick = 26;
  } else if (P.grind) {
    base(S.grind); const k = sin(T * 5.3) * 0.7 + sin(T * 8.1) * 0.3; want[0] += k * 0.42; want[5] -= k * 0.42; want[12] = k * 0.13; want[15] = -k * 0.1; want[16] += k * 0.012; want[17] += abs(k) * 0.12; mix(S.land, clamp(P.crouch, 0, 1) * 0.6); if (ch) mix(S.wind, min(1, ch.t * 4) * (0.4 + 0.4 * wound())); turn = 0.15; quick = 18;
  } else if (P.air) {
    base(S.air); mix(S.grab, clamp(max(abs(steer) * 1.6 - 0.4, (P.airT > 0.25 && P.big > 0.6 ? 0.9 : 0)), 0, 1)); mix(S.throwUp, clamp(P.kick * 2 - 1, 0, 1)); want[0] += sin(T * 8) * 0.1; want[5] += cos(T * 8) * 0.1; quick = 12; if (fl.todo.length) { base(S.tuck); mix(S.grab, 0.55); quick = 20; }
  } else if (G.mode === 'surf' && G.flick) {
    if (G.armed === null) { base(S.ready); want[17] += sin(T * 9) * 0.1; } else { base(S.wind); quick = 9; }
  } else {
    base(S.ride); mix(S.tuck, clamp(P.boost / 5 - 0.25, 0, 0.75)); mix(L > 0 ? S.toe : S.heel, clamp(abs(L) * 1.15, 0, 1)); mix(S.land, clamp(P.crouch, 0, 1)); if (ch) { const k = min(1, ch.t * 4); mix(S.wind, k * (0.45 + 0.55 * wound())); want[12] += sin(T * 34) * 0.03 * wound(); }
    want[0] += sin(T * 3.1) * 0.09; want[5] += sin(T * 2.7 + 1.3) * 0.11; want[3] += sin(T * 3.1 + 0.6) * 0.08; want[8] += sin(T * 3.4) * 0.1; want[16] += sin(T * 1.9) * 0.008;   // always finding his balance
    want[17] += sin(P.d * 0.24) * 0.1 + sin(beat) * 0.035;                                  // knees soak up the swell, and nod to the song
  }
  if (G.cheer > 0 && P.stun <= 0 && G.mode === 'surf') { const k = min(1, G.cheer * 3); want[5] = lerp(want[5], 0.75 + sin(G.cheer * 22) * 0.25, k); want[6] = lerp(want[6], 1.25, k); want[8] = lerp(want[8], 0.45, k); want[9] = lerp(want[9], 0, k); want[10] = lerp(want[10], 0.05, k); quick = 16; }   // fist in the air
  want[14] = turn - want[11] * 0.8;                                                        // he keeps looking where he's going
  const k = ease(quick, dt); for (let i = 0; i < want.length; i++) pose_[i] += (want[i] - pose_[i]) * k;
  M.setPose(r, pose_);
}
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// ---------- drawing ----------
const cam = { p: new THREE.Vector3(), l: new THREE.Vector3(), snap: true };
const WAIST = 0.52;                 // the middle of him, tucked, in his own size
function pose(dt) {
  const r = ollie, T = G.time, p = r.root.position;
  if (G.mode === 'fly' || G.mode === 'card') {
    if (!fly) return;
    flightPos(p, fly.at).add(fly.off); const calm = fly.done ? 1 : 0;
    r.root.rotation.set(lerp(r.root.rotation.x, calm ? 0.1 : -0.25, ease(3, dt)), 0, sin(T * 1.6) * 0.12 * (calm + 0.4));
    if (calm) p.y += sin(T * 1.5) * 0.4;
    { const q = min(fly.t, 6), a = fly.done ? 0 : fly.reach || fly.t < 0.9 ? -ease(1, q * q / (q + 0.35) * 1.3) * PI * 4 : -PI * 2; r.flip.rotation.x = a; r.flip.position.set(0, WAIST - WAIST * cos(a), -WAIST * sin(a)); } P.spin *= 0.9;
    if (calm && fly.reach) P.spin = sin(T * 3) * 0.5;
  } else if (G.mode === 'leap') {
    p.set(P.x, P.y, -P.d);
    r.root.rotation.x = lerp(r.root.rotation.x, clamp(P.vy / P.vy0, 0, 1) * 0.5, ease(7, dt)); r.root.rotation.y *= 1 - ease(3, dt); r.root.rotation.z = lerp(r.root.rotation.z, -0.22, ease(5, dt)); r.flip.rotation.set(0, 0, 0); r.flip.position.set(0, 0, 0); P.lean *= 1 - ease(5, dt);
  } else {
    M.place(p, P.u, P.d); p.y = P.y;
    const pitch = atan((M.height(P.u, P.d + 1) + rampAt(P.u, P.d + 0.6) - M.height(P.u, P.d - 1) - rampAt(P.u, P.d - 0.6)) / 2), roll = atan((M.height(P.u + 0.5, P.d) - M.height(P.u - 0.5, P.d)));
    const yaw = P.v > 1 ? atan2(P.vu, P.v) : 0;
    P.lean = lerp(P.lean, clamp(P.vu / 13, -1, 1) * 0.55, ease(9, dt));
    r.root.rotation.order = 'YXZ';
    r.root.rotation.y = -(yaw + atan(M.curveSlope(P.d)));
    r.root.rotation.x = lerp(r.root.rotation.x, P.air ? 0.05 + max(0, P.kick - 0.35) * 0.95 : pitch, ease(P.kick > 0.35 ? 18 : P.air ? 5 : 16, dt));
    r.root.rotation.z = WORLDS[at].pipe ? -P.lean * (1 - min(1, abs(P.tilt) / 1.1)) + P.tilt : -P.lean + (P.air || P.grind ? sin(T * 5.3) * 0.05 * P.slide : roll * 0.7);
    let turn = fl.todo.length ? fl.a * TRICKS[fl.todo[0]].swipe : 0;
    if (tumble) { tumble.t += dt; const q = min(1, tumble.t / 0.55); turn = lerp(tumble.a, 1, 1 - (1 - q) * (1 - q)) * tumble.way; p.y += sin(q * PI) * 0.9; if (q >= 1) tumble = null; }
    const a = -turn * PI * 2; r.flip.rotation.x = a; r.flip.position.set(0, WAIST - WAIST * cos(a), -WAIST * sin(a));      // round his middle, not his feet
    r.flip.rotation.z = P.stun > 0 ? sin(P.stun * 26) * 0.35 * P.stun : 0;
  }
  P.slide = lerp(P.slide || 0, P.grind && G.mode === 'surf' ? 1 : 0, ease(14, dt)); r.spin.rotation.y = -P.spin + P.slide * PI * 0.42;      // board across the rail, body facing down it
  P.crouch = max(0, P.crouch - dt * 3);
  r.body.rotation.y = lerp(r.body.rotation.y, G.mode === 'title' ? -0.55 : fly?.done ? -PI + 0.35 : -PI / 2, ease(8, dt));
  move(r, dt, T);
  r.tail.rotation.set(sin(T * 5) * 0.14 - clamp(P.v / 60, 0, 0.5) * -0.6, 0, -0.18 + sin(T * 7) * 0.18);
}
const orient = new THREE.Vector3();
function draw(dt) {
  const T = G.time, k = clamp(energy / GOAL, 0, 1);
  pose(dt);
  const p = ollie.root.position; ollie.root.visible = G.mode !== 'gulp' || G.t < 0.35;
  // small things in view
  stars.start(); wisps.start(); rocks.start(); ramps.start(); jellies.start(); corals.forEach(c => c.start()); plumes.start(); let nb = 0, nt = 0; const io = WORLDS[at].io;
  const blob = (u, d, s, a = 1) => { if (nb >= 340) return; const sl = atan((M.height(u, d + 0.5) - M.height(u, d - 0.5))), ro = atan(M.height(u + 0.5, d) - M.height(u - 0.5, d)); M.place(_v, u, d, 0.08); _q.setFromEuler(_e.set(sl, 0, ro)); blobs.setMatrixAt(nb++, _m.compose(_v, _q, _s.set(s, 1, s))); };
  const onSlope = G.mode !== 'fly' && G.mode !== 'card';
  if (onSlope) for (let i = first; i < items.length; i++) {
    const o = items[i]; if (o.d > P.d + 235) break; if (o.gone || (o.d < P.d - 11 && o.type !== 'planet')) continue;
    const bob = sin(T * 2.4 + o.phase) * 0.14, near = clamp((P.d + 235 - o.d) / 35, 0, 1);
    if (o.sway && G.mode !== 'surf') { const lim = WORLDS[at].pipe ? 14 : 8.4; o.u = clamp(o.u0 + sin(T * 1.25 + o.phase) * o.sway, -lim, lim); }
    M.place(_v, o.u, o.d, o.up + bob);
    if (o.type === 'jelly' && io) {                                  // a geyser: it blows as you get near
      const g = o.d - P.d, e = G.mode === 'title' ? 0.55 : clamp((30 - g) / 12, 0, 1) * (o.spent ? smooth(o.cd * 5 - 4) : clamp((g + 3) / 3, 0, 1)), puff = 0.16 + 0.05 * sin(T * 5 + o.phase); if (o.cd) o.cd = max(0, o.cd - dt);
      if (e > 0 && !o.blown && G.mode === 'surf') { o.blown = 1; music.sfx('rumble'); }
      M.place(_v, o.u, o.d, 0); _q.setFromEuler(_e.set(-0.1, 0, sin(T * (e ? 40 : 2) + o.phase) * 0.025)); jellies.put(_m.compose(_v, _q, _s.setScalar(1.3 * near)), WHITE);
      _v.y += 1.15; const y = lerp(puff, 1.75 + sin(T * 13 + o.phase) * 0.13, e), x = lerp(puff * 1.4, 0.95 + sin(T * 17) * 0.05, e); _q.setFromEuler(_e.set(0, T * 1.4 + o.phase, 0)); plumes.put(_m.compose(_v, _q, _s.set(x * near, y * near, x * near)), STEAM);
      if (o.d < P.d + 90) blob(o.u, o.d, 3.8); continue;
    }
    if (o.type === 'jelly') {
      o.sq = max(0, o.sq - dt * 1.5); if (o.cd) o.cd = max(0, o.cd - dt); const j = o.sq * cos(o.sq * 16) * 0.55 + sin(T * 3 + o.phase) * 0.07;
      _q.setFromEuler(_e.set(-0.12, sin(T + o.phase) * 0.3, sin(T * 1.7 + o.phase) * 0.08)); jellies.put(_m.compose(_v, _q, _s.set((1 + j * 0.6) * 1.25 * near, (1 - j) * 1.25 * near, (1 + j * 0.6) * 1.25 * near)), JELLY[o.c]); if (o.d < P.d + 90) blob(o.u, o.d, 3.4); continue;
    }
    if (magnet && (o.type === 'star' || o.type === 'wisp')) { const q = clamp(1 - hypot(o.d - P.d, o.u - P.u) / 7, 0, 1) * 0.8; _v.lerp(_w.set(p.x, p.y + 1.2, p.z), q); }
    if (o.type === 'star') { _q.setFromEuler(_e.set(0, T * 2.2 + o.phase, 0)); stars.put(_m.compose(_v, _q, _s.setScalar(1.05 * near)), C3[o.c]); }
    else if (o.type === 'wisp') { _q.setFromEuler(_e.set(0, sin(T * 2 + o.phase) * 0.4, sin(T * 3 + o.phase) * 0.18)); wisps.put(_m.compose(_v, _q, _s.setScalar(1.35 * near)), C3[o.c]); }
    else if (o.type === 'rock') {
      let big = 1; if (o.fall && G.mode === 'surf' && nt < 20 && o.d < P.d + 84 && o.d > P.d + 24) { const e = min(1, (P.d + 84 - o.d) / 12, (o.d - P.d - 24) / 6); M.place(_w, o.u, o.d, -0.3); targets.setMatrixAt(nt++, _m.compose(_w, _q.identity(), _s.set(o.s * (3 + sin(T * 10) * 0.4), 11 * e, 1))); }      // a beam of light marks the spot
      if (o.fall && G.mode === 'surf' && !o.down) {                  // lobbed from a volcano, with its landing spot marked
        const g = o.d - P.d; if (g > 84) continue;
        if (g < 30) { o.down = 1; M.place(_v, o.u, o.d, 0.3); burst(_v, LAVA, 12, 8, 0.4); music.sfx('thud'); G.shake = max(G.shake || 0, 0.12); M.place(_v, o.u, o.d, o.up); }
        else {
          const h = (g - 30) * 0.85; big = 1 + min(0.7, h * 0.05); _v.y += h; _v.x += o.fall * h * 0.5; if (random() < dt * 45) burst(_v, random() < 0.5 ? LAVA : GLOW, 1, 1.5, 1);
        }
      }
      _q.setFromEuler(_e.set(T * 0.5 + o.phase, T * 0.7, 0)); rocks.put(_m.compose(_v, _q, _s.setScalar(o.s * near * big))); }
    else {
      const ready = energy >= NEED[o.kind]; if (o.ready !== ready) { o.ready = ready; o.mesh.setReady(ready); }
      o.mesh.visible = o.d > P.d - 9; o.mesh.position.copy(_v); o.mesh.scale.setScalar(RADIUS[o.kind] * near * (ready ? 1 + sin(T * 5 + o.phase) * 0.035 : 1)); o.mesh.rotation.set(-0.15, sin(T + o.phase) * 0.25 - (o.u - P.u) * 0.03, 0);
    }
    if (o.d < P.d + 90) blob(o.u, o.d, o.type === 'planet' ? RADIUS[o.kind] * 2.6 : o.type === 'rock' ? 3 : 1.3);
  }
  else for (const o of items) if (o.mesh) o.mesh.visible = false;
  for (const o of items.slice(0, first)) if (o.mesh) o.mesh.visible = false;
  for (const r of rampList) {
    if (!onSlope || r.d < P.d - 15 || r.d > P.d + 240) continue;
    const y0 = M.height(r.u, r.d), dy = y0 - M.height(r.u, r.d + 7), side = M.height(r.u + 0.5, r.d + 3) - M.height(r.u - 0.5, r.d + 3);
    _m.makeBasis(_v.set(1, side, 0), _w.set(0, 1, 0), orient.set(-(M.curve(r.d + 7) - M.curve(r.d)) / 7, dy / 7, 1)); _m.setPosition(M.curve(r.d) + r.u, y0, -r.d); ramps.put(_m);
  }
  // currents: chevrons flowing down their lane
  let na = 0;
  if (onSlope) for (const f of flows) if (f.d + f.len > P.d - 12 && f.d < P.d + 200) for (let x = (T * 9) % 2.4; x < f.len && na < 160; x += 2.4) {
    const d = f.d + x, u = flowU(f, d), e = min(1, x / 5, (f.len - x) / 5); _q.setFromEuler(_e.set(atan(M.height(u, d + 0.5) - M.height(u, d - 0.5)), -atan(M.curveSlope(d) + (flowU(f, d + 0.5) - flowU(f, d - 0.5))), 0, 'YXZ')); _e.order = 'XYZ';
    arrows.setMatrixAt(na, _m.compose(M.place(_v, u, d, 0.22), _q, _s.set(1.05 * e, 1, 1.05 * e))); arrows.setColorAt(na++, _c.set(M.RAINBOW[floor(((x / 2.4 - T * 3.75) % 6 + 6) % 6)]));
  }
  // and up the wall to where a half-pipe jump starts
  if (onSlope) for (const q of pipes) if (q.lip > P.d - 5 && q.lip < P.d + 190) {
    const at_ = (v, L) => { const l = abs(L), u = M.surfU(l), a = M.wallTilt(u), x = u - sin(a) * 0.25; return M.place(v, q.side * sign(L || 1) * x, q.lip - (q.span - L) * q.k, M.wall(u) + cos(a) * 0.25 - M.wall(x)); }, from = max(3, q.from);
    for (let x = (T * 9) % 2.4; x < q.span - from - 0.8 && na < 160; x += 2.4) {
      const L = from + x, e = min(1, x / 3, (q.span - L) / 1.5), a = M.wallTilt(M.surfU(L)) * q.side; at_(_v, L + 0.4); at_(_w, L - 0.4); orient.copy(_w).sub(_v).normalize(); _w.set(-sin(a), cos(a), 0); _s.crossVectors(_w, orient).normalize(); _w.crossVectors(orient, _s);
      at_(_v, L); _m.makeBasis(_s, _w, orient).scale(orient.set(1.2 * e, 1, 1.2 * e)).setPosition(_v); arrows.setMatrixAt(na, _m); arrows.setColorAt(na++, _c.set(M.RAINBOW[floor(((x / 2.4 - T * 3.75) % 6 + 6) % 6)]));
    }
  }
  // where to jump for a rail
  if (onSlope) for (const g of grinds) if (g.first && g.d > P.d - 2 && g.d < P.d + 170) for (let x = (T * 9) % 2.4; x < 13 && na < 160; x += 2.4) { const d = g.d - 17 + x, e = min(1, x / 3, (13 - x) / 2); _q.setFromEuler(_e.set(atan(M.height(g.u, d + 0.5) - M.height(g.u, d - 0.5)), -atan(M.curveSlope(d)), 0, 'YXZ')); _e.order = 'XYZ'; arrows.setMatrixAt(na, _m.compose(M.place(_v, g.u, d, 0.22), _q, _s.set(1.1 * e, 1, 1.1 * e))); arrows.setColorAt(na++, _c.set(M.RAINBOW[floor(((x / 2.4 - T * 3.75) % 6 + 6) % 6)])); }
  arrows.count = na; arrows.visible = na > 0; arrows.instanceMatrix.needsUpdate = arrows.instanceColor.needsUpdate = true;
  // the reef along both banks, and bubbles drifting up past you
  const reef = WORLDS[at].reef; bubbles.visible = !!reef && onSlope;
  if (reef && onSlope) {
    for (let i = floor((P.d - 14) / 11); i < (P.d + 235) / 11; i++) {
      const h = abs(sin(i * 12.9898) * 43758.5453) % 1, g = abs(sin(i * 78.233) * 12543.531) % 1, s = i % 2 ? 1 : -1, d = i * 11 + h * 6, near = clamp((P.d + 235 - d) / 40, 0, 1); if (d > M.LEN + 5) break;
      M.place(_v, s * (13.6 + g * 8), d, -2.4 - g * 1.5 + sin(T * 0.8 + i) * 0.25); _q.setFromEuler(_e.set(0, h * 6, s * -0.12)); corals[floor(h * 2.99)].put(_m.compose(_v, _q, _s.setScalar((1.35 + g * 1.3) * near)));
    }
    const B = bubbles.geometry.attributes.position, wrap = (x, n) => ((x % n) + n) % n;
    for (let i = 0; i < BUB; i++) { const x = i * 7.31, y = i * 3.77 + T * (1.2 + i % 5 * 0.4), z = i * 5.93; B.setXYZ(i, p.x - 24 + wrap(x + sin(T + i) * 0.6 - p.x, 48), p.y - 5 + wrap(y - p.y, 20), p.z + 8 - wrap(z + p.z, 85)); } B.needsUpdate = true;
  }
  // Io's banks: volcanoes, columns and crystals, with embers on the wind
  if (io) {
    sky.jove.rotation.y = T * 0.012; sky.ground.position.y = fly && !onSlope ? -fly.gone * 1.73 : 0; sky.ground.visible = onSlope || !fly || fly.gone < 525; sky.land.rotation.x = -P.d * 0.0011; sky.peaks.forEach((m, i) => m.scale.set(m.size, m.size * (1 + sin(T * 1.3 + i * 2) * 0.09), m.size));
    bubbles.visible = onSlope;
    if (onSlope) for (let i = floor((P.d - 16) / 13); i < (P.d + 235) / 13; i++) {
      const h = abs(sin(i * 12.9898) * 43758.5453) % 1, g = abs(sin(i * 78.233) * 12543.531) % 1, s = i % 2 ? 1 : -1, d = i * 13 + h * 6, near = clamp((P.d + 235 - d) / 40, 0, 1); if (d > M.LEN + 5) break;
      const kind = i % 4 < 2 ? 0 : 1 + floor(h * 1.99), z = (kind ? 1.5 + g * 1.1 : 2.2 + g * 1.7) * near;
      M.place(_v, s * (15.5 + (kind ? 0 : 4) + g * 9), d, -3 - g * 1.5); _q.setFromEuler(_e.set(0, h * 6, s * -0.05)); corals[kind].put(_m.compose(_v, _q, _s.setScalar(z)));
      if (!kind) { const e = 0.55 + 0.45 * smooth(sin(T * 0.9 + i * 1.7) * 1.4 + 0.3); _v.y += z * 1.45; _q.setFromEuler(_e.set(0, T * 0.5 + i, 0)); plumes.put(_m.compose(_v, _q, _s.set(z * 0.62 * (0.6 + e * 0.4), z * 0.85 * e, z * 0.62 * (0.6 + e * 0.4))), i % 3 ? FIRE : GLOW); if (d < P.d + 90 && random() < dt * 5 * e) { _v.y += z * 2; burst(_v, LAVA, 2, 5, 0.5); } }
    }
    const B = bubbles.geometry.attributes.position, wrap = (x, n) => ((x % n) + n) % n;
    if (onSlope) { for (let i = 0; i < BUB; i++) { const x = i * 7.31 + T * 1.6, y = i * 3.77 + T * (1.5 + i % 5 * 0.7), z = i * 5.93; B.setXYZ(i, p.x - 24 + wrap(x + sin(T * 2 + i) * 0.8 - p.x, 48), p.y - 5 + wrap(y - p.y, 20), p.z + 8 - wrap(z + p.z, 85)); } B.needsUpdate = true; }
  }
  // the steel's banks: amps that thump to the song, guitars and cogs, sweeping lights, slow far-off lightning, sparks on the wind
  if (WORLDS[at].metal) {
    sky.ground.position.y = fly && !onSlope ? -fly.gone * 1.73 : 0; sky.ground.visible = onSlope || !fly || fly.gone < 525; sky.land.rotation.x = -P.d * 0.0011; sky.lamps.forEach((m, i) => m.rotation.set(-0.12 + sin(T * 0.31 + i) * 0.1, 0, sin(T * 0.42 + i * 1.9) * 0.42));
    sky.bolts.forEach((m, i) => { const q = (T * 0.11 + i / 3) % 1; m.material.opacity = q < 0.12 ? smooth(q / 0.012) * (1 - smooth(q / 0.12)) * 0.9 : 0; });
    bubbles.visible = onSlope; const thump = 1 + 0.05 * (0.5 + 0.5 * cos(T * PI * 2 * music.bpm / 60)) ** 3;
    if (onSlope) for (let i = floor((P.d - 16) / 14); i < (P.d + 235) / 14; i++) {
      const h = abs(sin(i * 12.9898) * 43758.5453) % 1, g = abs(sin(i * 78.233) * 12543.531) % 1, s = i % 2 ? 1 : -1, d = i * 14 + h * 6, near = clamp((P.d + 235 - d) / 40, 0, 1); if (d > M.LEN + 5) break;
      const kind = i % 5 < 2 ? 0 : i % 5 === 4 ? 2 : 1, z = (kind === 0 ? 1.5 + g * 0.6 : kind === 1 ? 1.15 + g * 0.5 : 1.3 + g * 0.5) * near; M.place(_v, s * (17.5 + g * 7), d, -3 - g * 1.5); _q.setFromEuler(_e.set(0, kind === 2 ? T * 0.4 * s : s * -0.55, kind === 1 ? s * -0.16 : 0)); corals[kind].put(_m.compose(_v, _q, _s.set(z * (kind ? 1 : thump), z, z * (kind ? 1 : thump))));
    }
    const B = bubbles.geometry.attributes.position, wrap = (x, n) => ((x % n) + n) % n;
    if (onSlope) { for (let i = 0; i < BUB; i++) { const x = i * 7.31 + T * 0.8, y = i * 3.77 + T * (1.1 + i % 5 * 0.6), z = i * 5.93; B.setXYZ(i, p.x - 24 + wrap(x + sin(T * 2.4 + i) * 0.7 - p.x, 48), p.y - 5 + wrap(y - p.y, 20), p.z + 8 - wrap(z + p.z, 85)); } B.needsUpdate = true; }
  }
  // the ice's banks: spires, arches and snowmen, with snow on the wind
  if (WORLDS[at].ice) {
    sky.aurora.uniforms.t.value = T; sky.ground.position.y = fly && !onSlope ? -fly.gone * 1.73 : 0; sky.ground.visible = onSlope || !fly || fly.gone < 525; sky.land.rotation.x = -P.d * 0.0011; sky.peaks.forEach((m, i) => m.scale.set(m.size, m.size * (1 + sin(T * 1.1 + i * 2) * 0.1), m.size));
    bubbles.visible = onSlope;
    if (onSlope) for (let i = floor((P.d - 16) / 13); i < (P.d + 235) / 13; i++) {
      const h = abs(sin(i * 12.9898) * 43758.5453) % 1, g = abs(sin(i * 78.233) * 12543.531) % 1, s = i % 2 ? 1 : -1, d = i * 13 + h * 6, near = clamp((P.d + 235 - d) / 40, 0, 1); if (d > M.LEN + 5) break;
      const kind = i % 5 === 2 ? 2 : h < 0.6 ? 0 : 1; M.place(_v, s * (26.5 + g * 9), d, -2.2 - g * 2); _q.setFromEuler(_e.set(0, kind === 2 ? s * -0.7 : h * 6, s * -0.05)); corals[kind].put(_m.compose(_v, _q, _s.setScalar((kind === 2 ? 1.5 : 1.7 + g * 1.5) * near)));
    }
    const B = bubbles.geometry.attributes.position, wrap = (x, n) => ((x % n) + n) % n;
    if (onSlope) { for (let i = 0; i < BUB; i++) { const x = i * 7.31 + T * 1.3, y = i * 3.77 - T * (1.6 + i % 5 * 0.6), z = i * 5.93; B.setXYZ(i, p.x - 24 + wrap(x + sin(T * 1.4 + i) * 1.1 - p.x, 48), p.y - 5 + wrap(y - p.y, 20), p.z + 8 - wrap(z + p.z, 85)); } B.needsUpdate = true; }
  }
  targets.count = nt; targets.visible = nt > 0; targets.instanceMatrix.needsUpdate = true; plumes.end();
  corals.forEach(c => c.end()); jellies.end();
  stars.end(); wisps.end(); rocks.end(); ramps.end();
  party.draw(dt, camera, blob); party.tell(dt, p, ollie, pose_, energy);
  if (onSlope && G.mode !== 'leap' && ollie.root.visible) { const h = max(0, P.y - M.height(P.u, P.d)); blob(P.u, P.d, 3 / (1 + h * 0.12)); }
  blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
  // moons you have gathered
  moons.forEach((m, i) => { m.at = min(1, m.at + dt * 1.8); const a = T * 1.9 + i * PI * 2 / moons.length, R = 2.1 + (i % 2) * 0.4; _w.set(p.x + cos(a) * R, p.y + 1.7 + sin(a * 1.3 + i) * 0.5, p.z + sin(a) * R); m.mesh.position.lerp(_w, m.at < 1 ? ease(9, dt) + m.at * 0.2 : 1); m.mesh.scale.setScalar(lerp(m.k, 0.15 + m.kind * 0.045, m.at)); m.mesh.rotation.y = sin(T + i) * 0.5; m.mesh.visible = ollie.root.visible; });
  aura.position.set(p.x, p.y + 1.1, p.z); aura.scale.setScalar(3.6 + white * 6 + sin(T * 5) * 0.2); aura.material.opacity = (shield ? 0.2 : 0) + white * 0.5; aura.visible = ollie.root.visible && aura.material.opacity > 0.01; aura.material.color.setHSL(shield ? 0.52 : 0.12, 1, 0.72);     // only for the shield and the warp flash: energy lights the suit, never a haze over the view
  ollie.shine(1 + k * (0.3 + sin(T * 5) * 0.05));
  { const k = wound(), on = !!ch && k > 0; arc.visible = arcBack.visible = on;
    if (on) { arcGeo.setDrawRange(0, ceil(k * ARC) * 6); const s = k >= 1 ? 1.12 + sin(T * 14) * 0.1 : 1; _v.set(0, -0.95, 0).applyQuaternion(camera.quaternion); for (const m of [arc, arcBack]) { m.position.copy(p).add(_v); m.quaternion.copy(camera.quaternion); m.scale.setScalar(s); } if (k >= 1) arc.material.color.setHSL(T * 0.9 % 1, 1, 0.72); else arc.material.color.set(0xfff1c9).lerp(C3[0], k); }
  }
  // wake and spray
  if (onSlope && G.mode === 'surf') {
    const l = wakePts[wakePts.length - 1]; M.place(_v, P.u, P.d, 0.1);
    if (!l || _v.distanceToSquared(l.p) > 0.4) { wakePts.push({ p: _v.clone(), a: P.air || P.grind ? 0 : 1, w: 0.34 + abs(P.lean) * 0.5 }); if (wakePts.length > WN) wakePts.shift(); }
    if (!P.air && !P.grind && random() < dt * (14 + abs(P.lean) * 95)) { const b = parts[bitN++ % 150]; b.life = b.max = 0.45; b.p.copy(_v); b.v.set(-P.lean * 11 + (random() - 0.5) * 3, 2.5 + random() * 3.5, -P.v * 0.35); b.c = C3[floor(random() * 3)]; b.s = 0.2 + random() * 0.14; }
  }
  for (let i = 0; i < WN; i++) {
    const [wr, wg, wb] = WORLDS[at].wake || [0.7, 0.9, 1], w = wakePts[min(i, wakePts.length - 1)], q = w ? i / max(1, wakePts.length) : 0, W = w ? w.w * (1.9 - q) : 0;
    const x = w ? w.p.x : 0, y = w ? w.p.y : 0, z = w ? w.p.z : 0;
    wakeP.set([x - W, y, z, x + W, y, z], i * 6); const a = w ? w.a * q * 0.55 : 0; wakeC.set([wr, wg, wb, a, wr, wg, wb, a], i * 8);
  }
  wakeGeo.attributes.position.needsUpdate = wakeGeo.attributes.color.needsUpdate = true; wake.visible = onSlope && wakePts.length > 2;
  parts.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt); } _q.setFromEuler(_e.set(0, T * 6 + i, i)); bits.setMatrixAt(i, _m.compose(b.p, _q, _s.setScalar(b.life > 0 ? b.s * b.life / b.max : 0))); bits.setColorAt(i, b.c); });
  bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true;
  // the hole
  hole.visible = onSlope && G.mode !== 'leap' && (G.mode !== 'surf' || gap < 30);
  { const back = G.mode === 'title' ? 7 : G.mode === 'gulp' ? lerp(17, 4, clamp(G.t * 2.2, 0, 1)) : 17, d = P.d - max(gap, -4) - back; M.place(hole.position, lerp(0, P.u, clamp(1 - gap / 25, 0, 1)), d, 5.4 + sin(T * 1.3) * 0.5); hole.rotation.set(0.05, PI + (G.mode === 'title' ? 0.12 : 0), sin(T * 0.9) * 0.08); hole.ring.rotation.y = T * 0.6; hole.scale.setScalar(G.mode === 'title' ? 0.62 : 1); if (G.mode === 'title') hole.position.x += camera.aspect < 0.8 ? -4.5 : 7; }
  $('vignette').style.opacity = G.mode === 'surf' ? clamp(1 - gap / 26, 0, 1) * 0.95 : G.mode === 'gulp' ? 1 : 0;
  // the warp
  const flying = G.mode === 'fly' || G.mode === 'card', falling = G.drop && G.mode === 'surf' ? 1 - smooth(P.airT / 1.5) : 0;
  const rush = G.mode === 'leap' ? smooth((G.t / P.hang - 0.2) / 0.8) * 0.6 : flying && fly && !fly.done ? 0.6 + 0.4 * min(1, fly.t * 3) : falling;
  rings.start(); streaks.visible = rush > 0; galaxy.visible = flying; drawGate(dt, p);
  if (rush > 0) { const L = max(0.4 + rush * 3, flying ? clamp(fly.speed * SPAN * 0.09, 0.4, 26) : falling * 22); for (let i = 0; i < 130; i++) { const a = i * 2.4, R = 5 + (i * 7.3 % 24), span = 150, zz = p.z + 20 - ((i * 37.7 + p.z * -1) % span + span) % span; streaks.setMatrixAt(i, _m.compose(_v.set(p.x + cos(a) * R, p.y + 1 + sin(a) * R, zz), _q.identity(), _s.set(rush, rush, L))); } streaks.instanceMatrix.needsUpdate = true; }
  if (flying && fly) {
    const z = GOAL * LY; for (let i = 1; i <= 10; i++) { flightPos(_v, i * z / 10); _v.y += 1; _q.setFromEuler(_e.set(0.18, 0, T * 0.5 + i)); rings.put(_m.compose(_v, _q, _s.setScalar(i === 10 ? 2.4 : 1))); }
    flightPos(_v, z + 45 / SPAN); galaxy.position.copy(_v); galaxy.scale.setScalar(230 + (fly.done && fly.reach ? 90 : 0)); galaxy.material.rotation = T * 0.12;
    if (!fly.done && random() < dt * 90) burst(p, C3[floor(random() * 3)], 1, 2, 0.4);
  }
  rings.end();
  slope.visible = !flying || fly.gone < 190; slope.mat.uniforms.t.value = T % 1000; slope.mat.uniforms.glow.value = k;
  view(dt, p);
  sky.position.copy(camera.position); sky.far.forEach((m, i) => { m.rotation.y = sin(T * 0.1 + i) * 0.25; }); sky.children[0].rotation.y = P.d * 0.0002;
  if (sky.whale) { const a = T * 0.02 + 0.55; sky.whale.position.set(cos(a) * 330 - 390, 118 + sin(T * 0.5) * 9, -600); sky.whale.rotation.set(0, 0.25 + sin(T * 0.25) * 0.1, sin(T * 0.5 + 0.8) * 0.06); }
  // energy bar
  if (G.flick && G.mode === 'surf') { const h = head_.copy(ollie.root.position); h.y += 2.3; h.project(camera); $('flick').style.top = max(0, (1 - h.y) / 2 * innerHeight).toFixed(1) + 'px'; }      // the warp prompt sits just above his head
  shown += (energy - shown) * ease(8, dt); $('fill').style.clipPath = `inset(0 ${(100 - clamp(shown / GOAL, 0, 1) * 100).toFixed(1)}% 0 0 round 16px)`; $('bar').classList.toggle('full', energy >= GOAL);
  $('tick1').classList.toggle('on', energy >= NEED[1]); $('tick2').classList.toggle('on', energy >= NEED[2]);
  const st = energy < NEED[1] ? 0 : energy < NEED[2] ? 1 : energy < GOAL ? 2 : 3; if (st !== stage) { stage = st; } music.level(G.mode === 'title' || G.mode === 'card' ? 0 : max(stage, G.trip?.lap ? 1 : 0)); music.wind(G.mode === 'surf' && !G.paused ? P.v / 30 : 0, abs(P.lean), clamp(1 - gap / 26, 0, 1) * (G.mode === 'surf' ? 1 : 0));
  white = max(0, white - dt * 0.8); renderer.toneMappingExposure = 1;
}
function view(dt, p) {
  const T = G.time, tall = camera.aspect < 0.8; let fov = tall ? 74 : 58, k = 10;
  if (G.mode === 'title') {
    M.place(cam.p, tall ? 0.4 : 1.2, P.d + (tall ? 9.5 : 7.2), 3 + sin(T * 0.7) * 0.12); M.place(cam.l, tall ? 0.3 : -2.7, P.d - 3, tall ? -1.6 : 2); k = 4; fov = tall ? 62 : 52;
  } else if (G.mode === 'fly' || G.mode === 'card') {
    const c = fly?.done; if (c) { const a = T * 0.18; cam.p.set(p.x + sin(a) * 1.5 + (tall ? 0 : 2), p.y + (tall ? 0.4 : 1.6), p.z + (tall ? 11 : 9)); cam.l.set(p.x + (tall ? 0 : 5), p.y + (tall ? -4.6 : 0.6), p.z - 6); k = 2.5; }
    else { cam.p.set(p.x, p.y + 3, p.z + 9.5); cam.l.set(p.x, p.y + 2.2, p.z - 14); k = lerp(6, 14, smooth(fly.t / 1.2)); fov += clamp((fly?.speed || 0) * 0.07, 0, 26); }
  } else if (G.mode === 'leap') {
    // hang back at the lip and watch him go
    const far = P.d - M.LEN, lip = M.height(0, M.LEN), x = M.curve(M.LEN - 9);
    cam.p.set(lerp(x, p.x, 0.3) + (tall ? 1.5 : 4), lip + 3.4 + (p.y - lip) * 0.18, -(M.LEN - 9.5 + far * 0.55)); cam.l.set(p.x, p.y + (tall ? -0.5 : 0) - 1, p.z); k = 9; fov = tall ? 72 : 58;
    const go = smooth(G.t / P.hang) * 0.85; cam.p.lerp(_w.set(p.x, p.y + 2.6, p.z + 10), go); cam.l.lerp(_w.set(p.x, p.y + 2, p.z - 12), go);      // already drawing in behind him for the warp
  } else {
    const back = tall ? 9.2 : 8, h = M.height(P.u, P.d), air = max(0, P.y - h), up = max(0, air - 2.5);      // follow him all the way up on a big one
    const cu = WORLDS[at].pipe ? tall ? 0.9 : 0.84 : 0.82, lu = cu > 0.82 ? cu + 0.04 : 0.9; M.place(cam.p, P.u * cu, P.d - back); cam.p.y = max(M.height(P.u * cu, P.d - back) + 1.8, h + (tall ? 6 : 5) + air * 0.55 + up * 0.25);
    M.place(cam.l, P.u * lu, P.d + 9); cam.l.y = M.height(P.u * lu, P.d + 9) + (tall ? 0.6 : 1.4) + air * (tall ? 0.55 : 0.78) + up * (tall ? 0.4 : 0.36); fov += min(30, (P.v - 17) * 0.55); k = 16;
    if (G.drop) {                                                     // high above the next slope: stay right behind him and look down to where he will land
      const q = smooth((air - 4) / 22), to = P.d + 34; cam.p.lerp(_w.set(p.x, p.y + 3.4, p.z + 10), q); cam.l.lerp(_w.set(lerp(p.x, M.curve(to), 0.4), lerp(p.y, M.height(0, to), 0.42), -to), q);
    }
  }
  const snap = cam.snap; cam.snap = false;
  if (snap) { view.p = cam.p.clone(); view.l = cam.l.clone(); }
  // follow tightly along the slope, gently everywhere else, so speed never leaves the camera behind
  if (view.mode !== G.mode && !snap && !(view.mode === 'leap' && G.mode === 'fly')) view.blend = 1; view.mode = G.mode; view.blend = max(0, (view.blend || 0) - dt * 1.1);
  const soft = view.blend > 0 ? lerp(k, 5, view.blend) : k, dz = view.last !== undefined && (G.mode === 'surf' || G.mode === 'fly') ? p.z - view.last : 0, dy = G.drop ? p.y - view.lastY : G.mode === 'fly' ? dz * -0.18 : dz * 0.26, dx = view.lx !== undefined && G.mode === 'surf' ? 0 : 0;
  if (abs(dz) < (fly?.hop ? 80 : 12)) { view.p.z += dz; view.l.z += dz; view.p.y += dy; view.l.y += dy; view.p.x += dx; }
  view.last = p.z; view.lastY = p.y; view.p.lerp(cam.p, ease(soft, dt)); view.l.lerp(cam.l, ease(soft, dt));
  camera.position.copy(view.p); G.shake = max(0, (G.shake || 0) - dt); if (G.shake) { camera.position.x += sin(T * 70) * G.shake * 0.35; camera.position.y += cos(T * 83) * G.shake * 0.3; }
  camera.lookAt(view.l); camera.rotateZ(G.mode === 'surf' ? -P.lean * 0.07 : 0);
  if (abs(camera.fov - fov) > 0.05) { camera.fov = lerp(camera.fov, fov, ease(4, dt)); camera.updateProjectionMatrix(); }
}

function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); cam.snap = true; }
addEventListener('resize', resize);
function frame(dt) {
  if (G.trip && !G.paused) tripClock(dt);
  if (!G.paused) { readSteer(dt); const n = max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) step(dt / n); }
  draw(G.paused ? 0.0001 : dt); renderer.render(scene, camera);
  if (melt > 0) { melt = max(0, melt - dt / 0.6); $('melt').style.opacity = smooth(melt); }
  if (fly?.through) nextLap();
}
let last = 0, slow = 0, seen = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = (now - last) / 1000; last = now; if (G.frozen) return;
  frame(clamp(raw, 0.001, 0.05));
  // an older phone that can't keep up gets fewer pixels, not fewer frames
  if (raw < 0.2 && G.mode === 'surf') { seen++; if (raw > 0.024) slow++; if (seen > 150) { if (slow > 75 && ratio > 1) { ratio = max(1, ratio - 0.35); resize(); } seen = slow = 0; } }
}
// The version on the splash page is the stamp this very file was loaded with, so it always tells the truth.
const VERSION = new URL(import.meta.url).searchParams.get('v') || '?'; $('version').textContent = 'v' + VERSION;
party = makeParty({ grow, fillGrow, scene, G, P, save, floorAt, wear, toRoom, version: VERSION, get gravity() { return GRAV; }, get goal() { return GOAL; },
  sound() { music.unlock(); music.play(); }, home() { travel(save.at); toTitle(); },
  race(r) { G.paused = false; $('pauseCard').hidden = true; music.pause(false); travel(r.g); start(r.seed); } });
account = makeAccount({ save: () => save, hold() { handed = true; }, idle: () => G.mode === 'title' || G.mode === 'card', galaxies: WORLDS.length });
apply(); resize(); travel(at); toTitle(); party.invited(); requestAnimationFrame(loop);
if (DEBUG) window.__cs = { stroke, journey, clock, account, get melt() { return melt; }, get view() { return view; }, get skies() { return skies; }, get pipes() { return pipes; }, get tw() { return tw; }, M, get fl() { return fl; }, get tumble() { return tumble; }, TRICKS, knows, done, cam: camera, get ramps() { return rampList; }, charge, release, get wound() { return wound(); }, WORLDS, travel, toTitle, onward, showCard, look, get at() { return at; }, get flows() { return flows; }, get grinds() { return grinds; }, aura, get slope() { return slope; }, grindU, grindY, get ollie() { return ollie; }, get party() { return party; }, camera, G, P, frame, start, arm, renderer, get items() { return items; }, get energy() { return energy; }, set energy(v) { energy = v; }, get gap() { return gap; }, set gap(v) { gap = v; }, get counts() { return counts; }, get bumps() { return bumps; }, get fly() { return fly; }, set steer(v) { rib.id = -1; rib.k = v; }, NEED, save, step, buildSlope, simStep(dt) { readSteer(dt); step(dt / 2); step(dt / 2); }, surfTo(d) { P.d = d; P.y = floorAt(P.u, d); cam.snap = true; first = 0; } };
