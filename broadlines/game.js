// Broad Lines: paddle the Broad River, find the fish, cast, set the hook, reel.
import * as THREE from 'three';
import { PLACE, PLACES, HERE, mid, half, shore, height, shoalAt, SITES, WILD, ROCKS, LANDING, END, FT } from './river.js';
import { U, toon, setHour, buildSky, buildWater } from './water.js';
import { buildPlants, buildLand, buildRocks, buildLandmarks, buildGulls, buildCanoe, buildGuitar, sift } from './scenery.js';
import { FISH, KINDS, LOCAL, lives, hatch, fight as plan, lbs, inches, drawFish, buildFish, warmFish } from './fish.js';
import { buildInk } from './ink.js';
import { drawChart, place } from './chart.js';
import { audio } from './audio.js';
import { feel } from './feel.js';
import { buildGuitarPads, TUNINGS, notesIn } from './guitar.js';
import { BIRDS, KINDS as WINGED, LOCAL as NEARBY, haunts, Flock, buildPerches, warmBirds, setLens, outline } from './birds.js';
import { BY, TRAYS, PACKS, EARN, STOCK, SPOT, room, owned, called, match, picks, verdict, drawLure, picture, drawBox } from './tackle.js';
import { createAccount } from './tuko-account.js';
import { lens, STOPS, SHUTS, FILMS, WIDE, LONG, fovOf, meter, balance, frame, measure, judge } from './camera.js';

const $ = id => document.getElementById(id), { sin, cos, tan, abs, min, max, PI, floor, round, random, atan, atan2, hypot, exp, sign } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ease = (k, dt) => 1 - exp(-k * dt), V = (...a) => new THREE.Vector3(...a);
const DEBUG = new URLSearchParams(location.search).has('debug');

// ---------- tuning ----------
// sweep: stretches the time a fish takes to cross the bar. zone: widens the catching range. line: slips before it breaks.
// hook: seconds to set the hook. help: how far a cast is nudged toward the nearest rise.
const PACE = {
  easy: { name: 'Easy going', sweep: 1.4, zone: .07, line: 7, hook: 3.2, help: .3, note: 'Slower fish, a wider range and a little help with aim.' },
  steady: { name: 'Steady', sweep: 1.1, zone: .02, line: 5, hook: 2.1, help: .12, note: 'Fish run at their natural speed.' },
  sporting: { name: 'Sporting', sweep: .85, zone: -.02, line: 4, hook: 1.4, help: 0, note: 'Fast fish, light line and no help.' },
};
const DAWN = 6.25, DUSK = 19.75, HOURS_PER_SEC = 1 / 120;       // an hour on the river is two minutes
const SPOTS = 4, SPOT_HOURS = [2.4, 5.2];                       // how many spots at once, and how long each one lasts
const NEAR = 4, FAR = 28;                                        // shortest and longest cast, in metres
const LOAD = .3, SWEEP = .4, FAST = 3.2;                         // the pull, the swipe and the swipe speed that count as full, in screen heights
const LAZY = .35;                                                // share of the pull's reach that even the gentlest swipe gets
const TOP_SPEED = 6.6;
const SMALL = .5;                                                // unmarked spots hold fish from the smaller half of the range

// ---------- saved progress ----------
const START = { day: 1, hour: DAWN, best: {}, count: {}, log: [], today: [], pace: 'easy', musicVol: .6, soundVol: .8, feel: true, birds: {}, shots: 0, seen: {}, box: {} }, save = structuredClone(START);
try { Object.assign(save, JSON.parse(localStorage.getItem('tl-save'))); } catch { /* first visit */ }
if (!PACE[save.pace]) save.pace = 'easy';
// The tackle box. tied: what's on the line. packs: upgrades added. left: bait still in the bucket. taken: what each one has caught.
const box = save.box = Object.assign({ tied: 'worm', packs: [], left: {}, taken: {} }, save.box);
const restock = () => { for (const l of owned(box.packs)) if (l.tray === 'bait') box.left[l.id] = room(l.id, box.packs); };
for (const l of owned(box.packs)) if (l.tray === 'bait') box.left[l.id] ??= room(l.id, box.packs); if (!owned(box.packs).some(l => l.id === box.tied)) box.tied = 'worm';
const rig = () => BY[box.tied], afloat = () => rig().run === 'float', landedAll = () => Object.values(save.count).reduce((a, b) => a + b, 0), gifts = () => EARN.filter(n => landedAll() >= n).length - box.packs.length;
let album = {}; try { album = JSON.parse(localStorage.getItem('tl-photos')) || {}; } catch { /* no album yet */ }
let onStore = null;                                               // signed in, the account gets a copy too
const keep = () => { try { localStorage.setItem('tl-photos', JSON.stringify(album)); } catch { /* full: the picture stays until the page closes */ } onStore?.(); };
const store = () => { try { localStorage.setItem('tl-save', JSON.stringify(save)); } catch { /* private window */ } onStore?.(); };
const pace = () => PACE[save.pace];
// Older saves only had music and sound on or off: off becomes a slider at zero.
function levels() { for (const k of ['music', 'sound']) { if (save[k] === false) save[k + 'Vol'] = 0; delete save[k]; const v = save[k + 'Vol']; audio.level[k] = save[k + 'Vol'] = typeof v === 'number' && v >= 0 && v <= 1 ? v : START[k + 'Vol']; } audio.apply(); feel.on = save.feel; }
levels();

// ---------- scene ----------
THREE.ColorManagement.enabled = false;                          // colours are mixed by eye, like the prints
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, .15, 1200); scene.fog = new THREE.FogExp2(0, .003);
const hemi = new THREE.HemisphereLight(0xffffff, 0x6d6650, 2), sun = new THREE.DirectionalLight(0xffffff, 2); scene.add(hemi, sun);
let water, canoe, guitar, gulls, fish3, leaper, inked, flock, baseFov = 52, focus = 0, best = 1, step = 1;     // step: how much of the screen's best sharpness is in use
// Changing size wipes the picture, so it only ever happens at the start of a frame, with a new one drawn straight after. Done any later, the screen flashes.
let shape = '', stale = false;
function resize() { stale = false; const w = innerWidth, h = innerHeight; shape = w + 'x' + h; best = min(devicePixelRatio, 2.5, Math.sqrt(3.4e6 / (w * h))); const ratio = best * step; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = baseFov = w < h ? 64 : 52; camera.updateProjectionMatrix(); water?.size(w * ratio, h * ratio); inked?.size(floor(w * ratio), floor(h * ratio)); }
addEventListener('resize', () => { stale = true; });

// a camera-facing strip: used for the rod and the line
function strip(n, color) { const g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array(n * 6), 3), c = new Float32Array(n * 6), ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); for (let i = 0; i < n; i++) { const q = new THREE.Color(color(i / (n - 1))); q.toArray(c, i * 6); q.multiplyScalar(.55).toArray(c, i * 6 + 3); } g.setAttribute('position', p); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })), a = V(), b = V(); m.frustumCulled = false; m.visible = false;
  m.draw = (pts, w) => { for (let i = 0; i < n; i++) { a.copy(pts[min(n - 1, i + 1)]).sub(pts[max(0, i - 1)]); b.copy(camera.position).sub(pts[i]); const d = b.length(); a.cross(b).normalize().multiplyScalar(w(i / (n - 1), d)); p.setXYZ(i * 2, pts[i].x + a.x, pts[i].y + a.y, pts[i].z + a.z); p.setXYZ(i * 2 + 1, pts[i].x - a.x, pts[i].y - a.y, pts[i].z - a.z); } p.needsUpdate = true; }; scene.add(m); return m; }
const rod = strip(22, t => t < .13 ? '#c49a68' : t < .16 ? '#d9b45c' : abs((t * 6) % 1 - .5) < .05 ? '#d9b45c' : '#5b2a22'), line = strip(26, () => '#f3efe2');
line.material.depthTest = false; const arc = strip(41, () => '#fff6dc'), arcP = Array.from({ length: 41 }, () => V()); Object.assign(arc.material, { transparent: true, opacity: .85, depthWrite: false }); const rodP = Array.from({ length: 22 }, () => V()), lineP = Array.from({ length: 26 }, () => V());
const reel = new THREE.Group(); { const m = toon({ color: '#8d8a80', shininess: 90, specular: '#ddd8c8', fog: false }), k = toon({ color: '#39342c', fog: false }); const a = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, .05, 20).rotateZ(PI / 2), m), b = new THREE.Mesh(new THREE.CylinderGeometry(.027, .027, .056, 18).rotateZ(PI / 2), k), arm = reel.arm = new THREE.Group(), h = new THREE.Mesh(new THREE.BoxGeometry(.008, .085, .012), m), kn = new THREE.Mesh(new THREE.CylinderGeometry(.01, .012, .03, 10).rotateZ(PI / 2), k); kn.position.set(.018, .04, 0); arm.add(h, kn); arm.position.x = .036; reel.add(a, b, arm); reel.visible = false; scene.add(reel); }
const float = new THREE.Group(); { const red = toon({ color: '#b4362c' }), white = toon({ color: '#f6f0e0' }); float.add(new THREE.Mesh(new THREE.SphereGeometry(.085, 18, 10, 0, 7, 0, PI / 2), red), new THREE.Mesh(new THREE.SphereGeometry(.085, 18, 10, 0, 7, PI / 2, PI / 2), white), new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .22, 8).translate(0, .1, 0), red)); float.visible = false; scene.add(float); }
const drops = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const k = c.getContext('2d'); k.fillStyle = '#fff'; k.beginPath(); k.arc(16, 16, 13, 0, 7); k.fill(); const dot = new THREE.CanvasTexture(c); const N = 90, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3).fill(-50), v = Array.from({ length: N }, () => V()); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#f7f5ea', size: .035, map: dot, transparent: true, opacity: .85, depthWrite: false })); m.frustumCulled = false; scene.add(m); let at = 0; return { m, splash(x, z, k = 1) { for (let i = 0; i < 26 * k; i++) { const a = random() * 7, s = random() * 1.4 * k; p.set([x + cos(a) * .15, .05, z + sin(a) * .15], at * 3); v[at].set(cos(a) * s, 1.2 + random() * 2.4 * k, sin(a) * s); at = (at + 1) % N; } water.ring(x, z, 1.5 * min(1.5, k)); }, drip(q, n = 1) { for (let i = 0; i < n; i++) { p.set([q.x, q.y, q.z], at * 3); v[at].set((random() - .5) * n * .3, random() * n * .15, (random() - .5) * n * .3); at = (at + 1) % N; } }, step(dt) { for (let i = 0; i < N; i++) if (p[i * 3 + 1] > -1) { v[i].y -= 9 * dt; p[i * 3] += v[i].x * dt; p[i * 3 + 1] += v[i].y * dt; p[i * 3 + 2] += v[i].z * dt; if (p[i * 3 + 1] < 0) p[i * 3 + 1] = -50; } g.attributes.position.needsUpdate = true; } }; })();

// whatever is tied on, as a flat inked picture that hangs from the knot
const lure = new THREE.Mesh(new THREE.PlaneGeometry(1, .5).translate(.457, 0, 0), new THREE.MeshBasicMaterial({ alphaTest: .5, side: THREE.DoubleSide })), lureTex = {}; lure.visible = false; scene.add(lure);
const hangQ = new THREE.Quaternion(), AXIS = new THREE.Vector3(0, 0, 1);
function showLure(at, len, hang) {
  const id = box.tied; if (lure.is !== id) { lure.is = id; if (!lureTex[id]) { lureTex[id] = new THREE.CanvasTexture(drawLure(id)); lureTex[id].anisotropy = 4; } const m = lure.material, first = !m.map; m.map = lureTex[id]; if (first) m.needsUpdate = true; }
  lure.visible = true; lure.position.copy(at); lure.scale.setScalar(len * lerp(1, rig().size, .6)); if (hang) lure.quaternion.copy(camera.quaternion).multiply(hangQ.setFromAxisAngle(AXIS, -PI / 2 + sin(now * 1.7) * .06)); else lure.rotation.set(0, me.a + .75 + (cast?.wig || 0), 0);
}

// ---------- state ----------
let mode = 'title', sheet = null, now = 0;                       // title, paddle, ready, load, fly, wait, strike, reelin, fight, lift, card, free, photo
const me = { x: LANDING.x, z: mid(LANDING.x) + LANDING.v, a: 0, v: 0, turn: 0, twist: 0 };       // a: where you're looking, 0 is toward -z. twist: how far the canoe points away from that
const aim = (x, z) => atan2(-(x - me.x), -(z - me.z));          // heading that faces a point
let spots = [], goal = null, site = null, cast = null, bout = null, rises = [], stroke = 0, side = 1, rodA = .9, bend = 0, stand = 0;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const clock = h => { const m = floor(h * 12 + .001) * 5, H = floor(m / 60); return `${(H + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };

// ---------- words on screen ----------
let callT, hintT;
function call(big, small = '', secs = 2.2) { hint(''); $('call').textContent = big; if (small) { const s = document.createElement('small'); s.textContent = small; $('call').append(s); } $('call').classList.add('on'); clearTimeout(callT); if (secs) callT = setTimeout(() => $('call').classList.remove('on'), secs * 1000); }
const quiet = () => $('call').classList.remove('on');
function hint(t, secs = 0) { clearTimeout(hintT); if (t) $('hint').textContent = t; $('hint').classList.toggle('on', !!t); if (t && secs) hintT = setTimeout(() => hint(''), secs * 1000); }
function buttons(main = '', back = '') { if ($('bMain').textContent !== main) $('bMain').textContent = main; if ($('bBack').textContent !== back) $('bBack').textContent = back; }

// ---------- spots that come and go ----------
function addSpot(first, not) { const free = SITES.filter(s => !spots.some(q => q.site === s) && s !== not); if (!free.length) return; const s = free[floor(random() * free.length)], len = lerp(...SPOT_HOURS, random()); spots.push({ site: s, from: save.hour, until: min(DUSK, save.hour + len * (first ? .6 + random() * .5 : 1)), len }); }
function freshSpots() { spots = []; for (let i = 0; i < SPOTS; i++) addSpot(true); }
function checkSpots() {
  for (const s of [...spots]) if (save.hour >= s.until) {
    if (s === site && !['paddle', 'ready'].includes(mode)) continue;          // finish the cast you're on
    spots.splice(spots.indexOf(s), 1); if (save.hour < DUSK - 1.2) addSpot(false, s.site);
    if (s === site) { site = wilds.find(w => w.site === s.site); call('The big ones have moved on', 'Smaller fish are still here', 4); } else if (s === goal) { goal = null; call(`${s.site.name} has gone quiet`, 'Check the chart for a new spot', 4); }
  }
  gulls.forEach((g, i) => { const s = spots[i]?.site; s ? g.set(lerp(s.x, s.tx, .6), 0, lerp(s.z, s.tz, .6)) : g.set(0, -500, 0); });
}
const likely = s => KINDS.filter(k => (s.like[k] || 0) >= .7 * s.like[likes(s)]).map(k => ({ striper: 'stripers', whitebass: 'white bass', rainbow: 'rainbow trout', brown: 'brown trout', brook: 'brook trout' })[k] || k).join(' and ');
const likes = s => KINDS.slice().sort((a, b) => (s.like[b] || 0) - (s.like[a] || 0))[0];
// Everywhere else worth a cast: the little spots, and the charted ones when they're quiet. Rings and jumping fish give them away.
const wilds = [...SITES, ...WILD].map(site => ({ site, wild: true }));
function draw(s) { const early = save.hour < 8.5 || save.hour > 17, w = KINDS.map(k => (s.like[k] || 0) * rig().like[k] * (k === 'striper' ? early ? 1.5 : .6 : k === 'brown' ? early ? 1.4 : .75 : 1)); let r = random() * w.reduce((a, b) => a + b); return KINDS[w.findIndex(x => (r -= x) < 0)] || likes(s); }

// ---------- fishing ----------
const facing = s => atan2(-(s.tx - s.x), -(s.tz - s.z));
function fishHere(s) { site = s; me.a = wrap(me.a + me.twist); me.twist = 0; if (!s.wild) goal = null; document.body.classList.add('fishing'); mode = 'ready'; me.v = 0; me.turn = 0; canoeTo = { x: s.site.x, z: s.site.z, a: me.a + wrap(facing(s.site) - me.a) }; rises = []; rises.push(rise()); rises.push(rise()); ready(); }
let canoeTo = null;
function ready() { mode = 'ready'; cast = null; bout = null; quiet(); const out = bareHook(); document.body.classList.remove('busy'); buttons('', 'Paddle on'); if ((save.seen.cast | 0) < 3) { hint('Pull down, then swipe up toward a ring'); $('swipe').classList.add('on'); } else if (out) hint(out, 6); else if (!save.seen.box) hint('Tap the picture in the corner to open your tackle box', 8); else hint(!save.seen.turn ? 'Drag sideways to turn and fish another side' : save.seen.look ? '' : 'Drag the trees or sky down to look up', 7); }
// Out of that bait? Put on the next one, or a lure.
function bareHook() { const l = rig(); if (l.tray !== 'bait' || box.left[l.id] > 0) return ''; const n = owned(box.packs).find(q => q.tray === 'bait' && box.left[q.id] > 0) || BY.pumpkin; box.tied = n.id; tieUI(); store(); return `That was the last of the ${l.name.toLowerCase()}. You have ${called(n)} on now.`; }
// What the fish here are looking at: depth in feet (over the deep of the lake they hang partway down), the hour, and who's home.
const bottom = (x, z) => max(1, -height(x, z) * FT), holds = ft => min(HERE.lake ? 18 : 99, ft);          // in the lake, fish hang above the deepest water
const waterAt = (x, z, s) => ({ depth: holds(bottom(x, z)), hour: save.hour, like: s.like });
function leave() { mode = 'paddle'; site = null; rises = []; cast = null; canoeTo = null; buttons(); hint(''); $('swipe').classList.remove('on'); document.body.classList.remove('busy', 'fishing'); }
const sideView = () => atan(tan(baseFov * PI / 360) * camera.aspect);      // half the width of the view, as an angle
// Fish rise wherever you're facing: first at a good casting distance, then closer in, and failing that anywhere round the canoe.
function rise(old) {
  const s = site.site, a0 = canoeTo ? canoeTo.a : me.a, w = min(.37, sideView() - .1);
  for (const [n, wide, near] of [[90, w, 9], [60, w, 5], [90, PI, 6]]) for (let i = 0; i < n; i++) { const a = a0 + (random() * 2 - 1) * wide, d = near + random() * (22 - near), x = s.x - sin(a) * d, z = s.z - cos(a) * d; if (shore(x, z) < -1.4 && !ROCKS.some(r => hypot(r[0] - x, r[1] - z) < r[2] + .8) && !rises.some(r => r !== old && abs(wrap(r.a - a)) < .17)) return { x, z, d, a, t: random() * 1.2, life: 26 + random() * 22, out: 0 }; }
  return { x: lerp(s.x, s.tx, .55), z: lerp(s.z, s.tz, .55), d: 9, a: facing(s), t: 0, life: 30, out: 0 };
}
// Turning in your seat. The canoe stays where it is.
let spin = 0, spun = 0;
// Looking up at the mountains, or down at the water. gaze: the angle now, 0 is the usual view. A cast always brings the view back first.
let gaze = 0, rising = 0, settle = false;
const HIGH = .8, LOW = -.3, lookingUp = () => abs(gaze) > .1;
// A drag moves the view when it starts on the scenery, or anywhere once you're looking around. On the water it casts.
function scenery(e) {
  if (lookingUp() && !settle) return true; if (e.clientY > innerHeight * .6) return false;          // low on the screen is always a cast
  T.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, .5).unproject(camera).sub(camera.position); if (T.y > -.001) return true;
  const k = -camera.position.y / T.y; return shore(camera.position.x + T.x * k, camera.position.z + T.z * k) > 0;
}
function tiltBy(d) { settle = false; gaze = clamp(gaze + d, LOW, HIGH); if (!save.seen.look && gaze > .3) { save.seen.look = 1; hint(''); } }
function tilting(dt) {
  let t = 0; if (keys.ArrowUp || keys.KeyW) t = 1; if (keys.ArrowDown || keys.KeyS) t = -1; if (padIn && !padG && padIn.go) t = sign(padIn.go);
  if (sheet || mode !== 'ready') t = 0; rising = lerp(rising, t, ease(7, dt)); if (mode === 'ready' && abs(rising) > .01) tiltBy(rising * .8 * dt);
  document.body.classList.toggle('looking', mode === 'ready' && lookingUp() && !settle);
  if (mode === 'photo' || mode === 'guitar') return; if (mode !== 'ready' || settle || !t && !pullG && abs(rising) < .05 && !lookingUp()) { gaze *= 1 - ease(5, dt); if (abs(gaze) < .002) { gaze = 0; settle = false; } }
  if (mode === 'ready') buttons(lookingUp() && !settle ? 'Back to the water' : '', 'Paddle on');
}
function turnBy(d) { me.a += d; if (canoeTo) canoeTo.a += d; me.twist -= d; if ((spun += abs(d)) > .26) { spun = 0; feel.do('notch', .7); } if (!save.seen.turn && abs(me.twist) > .5) { save.seen.turn = 1; hint(''); } }
function turning(dt) {
  let t = 0; if (keys.ArrowLeft || keys.KeyA) t = -1; if (keys.ArrowRight || keys.KeyD) t = 1; if (padIn && !padG) t = padIn.turn || (abs(padIn.cx) > abs(padIn.cy) * 1.5 ? padIn.cx : 0) || t;
  if (sheet || mode !== 'ready') t = 0; spin = lerp(spin, t, ease(7, dt)); if (mode === 'ready' && abs(spin) > .01) turnBy(-spin * 1.15 * dt);
}

// The pull sets how far the cast could go. How long and how fast you swipe sets how much of that you get.
const reach = (load, swipe) => NEAR + (FAR - NEAR) * load * (LAZY + (1 - LAZY) * swipe);
// The float follows the line your finger draws: carry the swipe on up the screen until it crosses the water at that distance.
function bearing(from, to, d) {
  const at = b => { const a = me.a - b; return pt.set(me.x - sin(a) * d, 0, me.z - cos(a) * d).project(camera); }, w = innerWidth, h = innerHeight, m = (to.x - from.x) / max(1, from.y - to.y); let lo = -.62, hi = .62;
  for (let i = 0; i < 18; i++) { const b = (lo + hi) / 2, p = at(b), px = (p.x + 1) / 2 * w, py = (1 - p.y) / 2 * h; if (px < from.x + m * (from.y - py)) lo = b; else hi = b; } return (lo + hi) / 2;
}
function throwLine(load, len, speed, from, to, stick) {
  const d = reach(load, len * .5 + speed * .5), b = stick ?? bearing(from, to, d), a = me.a - b; let x = me.x - sin(a) * d, z = me.z - cos(a) * d;
  const nearest = () => rises.reduce((q, r) => { const e = hypot(r.x - x, r.z - z); return e < q[0] ? [e, r] : q; }, [99]);
  let [e, r] = nearest(); if (e < 5) { x = lerp(x, r.x, pace().help); z = lerp(z, r.z, pace().help); [e, r] = nearest(); }
  cast = { x, z, d: hypot(x - me.x, z - me.z), t: 0, time: .75 + d * .032 - speed * .25, off: e, rise: r, from: rodP[21].clone(), high: 2 + d * (.2 - speed * .06) }; mode = 'fly'; buttons(); hint(''); $('swipe').classList.remove('on'); document.body.classList.add('busy'); save.seen.cast = (save.seen.cast | 0) + 1; audio.do('cast', .6 + speed * .6); feel.do('cast', .6 + speed * .5);
}
function splashdown() {
  audio.do('plop'); feel.do('plop'); drops.splash(cast.x, cast.z, .5); const ft = `${round(cast.d * FT)} feet`;
  if (shore(cast.x, cast.z) > -.4) { call('On the bank', 'Reel in and try again', 2); mode = 'reelin'; cast.t = 0; return; }
  const r = cast.rise, off = r ? hypot(r.x - me.x, r.z - me.z) - cast.d : 0, sideways = r ? wrap(atan2(-(cast.x - me.x), -(cast.z - me.z)) - atan2(-(r.x - me.x), -(r.z - me.z))) * cast.d : 0;
  const by = abs(off) >= abs(sideways) ? `${max(5, round(abs(off) * FT / 5) * 5)} feet ${off > 0 ? 'short' : 'long'}` : `${max(5, round(abs(sideways) * FT / 5) * 5)} feet ${sideways > 0 ? 'left' : 'right'}`;
  if (cast.off < 1.9) call('Right on the rise', ft); else call(cast.off < 5 ? 'Good cast' : 'Wide of the rise', `${ft}, about ${by}`);
  const q = cast.off; cast.wait = q < 1.9 ? 1.8 + random() * 2.4 : q < 5 ? 3 + random() * 4 : 6 + random() * 6; cast.none = q > 8 && random() < .5; { const m = match(rig(), waterAt(cast.x, cast.z, site.site)); cast.wait *= lerp(1.35, .65, m); cast.luck = max(0, (q < 1.9 ? 1 : q < 5 ? .45 : 0) + (m - .55) * .6 + (rig().size - 1)); } cast.t = 0; cast.nib = cast.wait * .55; cast.dip = 0; mode = 'wait'; buttons('', 'Reel in');
}
function strike() { mode = 'strike'; if (rig().tray === 'bait') { box.left[box.tied]--; tieUI(); } if (rig().run === 'top') { drops.splash(cast.x, cast.z, 1.2); audio.do('splash'); } cast.t = 0; buttons(); audio.do('strike'); feel.do('strike'); drops.splash(cast.x, cast.z, .7); call('Fish on!', 'Tap to set the hook', 0); }
// The little fish on the reeling bar. Painted while the game loads, because painting a whole fish at the moment of the hook made the game skip.
const riders = {}, riderOf = k => { if (!riders[k]) { const c = riders[k] = document.createElement('canvas'); c.width = 280; c.height = 124; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(drawFish(k), 0, 0, 280, 124); g.getImageData(0, 0, 1, 1); } return riders[k]; };
function hookSet() {
  const f = hatch(draw(site.site), cast.luck, (site.wild ? SMALL : 1) * (site.wild ? rig().size : min(1, rig().size))); if (!save.log.length) { f.len = min(f.len, FISH[f.kind].len[0] + 4); f.lb = FISH[f.kind].k * f.len ** 3; }                    // a gentle first fish
  bout = { f, ...plan(f, pace()), pos: .5, dir: 1, c: .5, hits: 0, slips: 0, t: 0, last: 0, d0: cast.d, pull: 0, jump: -1, wob: random() * 9 }; mode = 'fight'; quiet(); fish3.set(f);
  $('fName').textContent = `${FISH[f.kind].name} on`; const c = $('rider'), g = c.getContext('2d'); g.clearRect(0, 0, 280, 124); g.drawImage(riderOf(f.kind), 0, 0);
  $('pulls').innerHTML = '<i></i>'.repeat(bout.need); $('line').innerHTML = '<i></i>'.repeat(pace().line); zone(); $('fight').hidden = false; document.body.classList.add('reeling'); audio.do('good'); feel.do('good'); hint((save.seen.reel | 0) < 3 ? 'Tap when the fish is inside the gold range' : ''); save.seen.reel = (save.seen.reel | 0) + 1;
}
function zone() { const z = bout.zone, c = bout.c; $('zone').style.top = (c - z / 2) * 100 + '%'; $('zone').style.height = z * 100 + '%'; }
function pull() {
  const b = bout; if (b.t - b.last < .2 || b.t < .35) return; b.last = b.t;             // a resting palm or a double tap doesn't count twice
  const ok = abs(b.pos - b.c) <= b.zone / 2 + .02, r = $('rail'); r.className = ''; void r.offsetWidth; r.className = ok ? 'hit' : 'miss'; setTimeout(() => r.className = '', 240);
  if (ok) { b.hits++; $('pulls').children[b.hits - 1].className = 'on'; b.pull = 1; audio.do('good'); feel.do('good'); if (b.hits >= b.need) return lift(); let c; do c = .16 + random() * .68; while (abs(c - b.c) < .16); b.c = c; zone(); if (random() < FISH[b.f.kind].jump * .55 && b.jump < 0) { b.jump = 0; audio.do('splash'); feel.do('leap'); } if (b.hits === b.need - 1) call('Almost in', '', 1.2); }
  else { b.slips++; $('line').children[pace().line - b.slips].className = 'off'; audio.do('slip'); feel.do('slip'); if (b.slips >= pace().line) return lost(); if (b.slips === pace().line - 1) call('Easy now', 'The line is about to go', 1.6); }
}
function lost() { audio.do('snap'); feel.do('snap'); $('fight').hidden = true; document.body.classList.remove('reeling'); hint(''); call('It broke off', 'There are more where that came from', 2.6); mode = 'reelin'; cast.t = -.9; bout = null; renew(cast.rise); }
function renew(r) { const i = max(0, rises.indexOf(r)); rises[i] = rise(rises[i]); }
function lift() { mode = 'lift'; cast.t = 0; $('fight').hidden = true; document.body.classList.remove('reeling'); hint(''); quiet(); audio.do('splash'); feel.do('splash'); drops.splash(cast.x, cast.z, 1.3); }
function plateOf(kind, el, caught = true) { const f = FISH[kind]; el.className = 'plate' + (caught ? '' : ' none'); el.innerHTML = `<div class="no"><span>Plate ${f.plate}</span><span>Broad River</span></div>`; const c = document.createElement('canvas'), s = drawFish(kind); c.width = s.width; c.height = s.height * .9; c.getContext('2d').drawImage(s, 0, -s.height * .05); el.append(c); el.insertAdjacentHTML('beforeend', `<strong>${f.name}</strong><em>${f.latin}</em>`); }
function landed() {
  const f = bout.f, b = save.best[f.kind], record = !b || f.lb > b.lb; save.count[f.kind] = (save.count[f.kind] || 0) + 1; const e = { kind: f.kind, len: f.len, lb: f.lb, day: save.day, at: site.site.name, hour: save.hour, on: box.tied }, t = box.taken[box.tied] ||= { n: 0, lb: 0 }, owed = gifts(); t.n++; t.lb = max(t.lb, f.lb); if (record) save.best[f.kind] = e; save.log.unshift(e); save.log.length = min(save.log.length, 40); save.today.push(e); store();
  $('cName').textContent = FISH[f.kind].name; $('cLb').textContent = lbs(f.lb); $('cLen').textContent = inches(f.len); $('cNote').textContent = !b ? `Your first ${FISH[f.kind].name.toLowerCase()}, on ${called(rig())}. It's in the journal.` : record ? `A new personal best, on ${called(rig())}. The old one was ${lbs(b.lb)}.` : `It took ${called(rig())} at ${e.at}, ${clock(e.hour)}`; $('cUp').hidden = gifts() <= owed; tieUI(); mode = 'card'; show('catch'); audio.do('land'); feel.do('land'); renew(cast.rise);
}

// ---------- sheets ----------
function show(id) { if (!id && acct?.state.conflict && !asked) id = askSave(); if (sheet) $(sheet).hidden = true; sheet = id; if (id) $(id).hidden = false; if (id === 'map') mapSheet(true); if (id === 'where') placeSheet(); if (id === 'book') bookSheet(); if (id === 'opts') { optSheet(); acctUI(); } if (id === 'box') boxSheet('whole'); picked = null; }
let charted = false;
function mapSheet(opened) {
  if (!charted) { drawChart($('chart').firstElementChild); charted = true; }
  const pins = $('pins'), list = $('spots'); pins.innerHTML = list.innerHTML = '';
  const b = document.createElement('div'); b.className = 'boat'; const [bx, by] = place(me.x, me.z); b.style.cssText = `left:${bx}%;top:${by}%;transform:rotate(${-me.a - me.twist}rad)`; pins.append(b);
  if (!spots.length) list.textContent = 'The river has gone quiet for the evening.';
  spots.slice().sort((a, b) => a.site.x - b.site.x).forEach((s, i) => {
    const [x, y] = place(s.site.x, s.site.z), p = document.createElement('button'); p.className = 'pin' + (s === goal ? ' on' : ''); p.style.cssText = `left:${x}%;top:${y}%;--p:${clamp((s.until - save.hour) / s.len, 0, 1) * 100}%`; p.innerHTML = `<b>${i + 1}</b>`; p.setAttribute('aria-label', s.site.name);
    const d = document.createElement('div'); d.className = 'spot' + (s === goal ? ' on' : ''); d.innerHTML = `<b>${i + 1}. ${s.site.name}</b><p>${s.site.note}. Best for ${likely(s.site)}.</p><p class="t">Good until ${clock(s.until)}</p><button class="btn">${s === site ? 'You are here' : 'Paddle there'}</button>`;
    d.lastChild.onclick = () => { audio.do('tap'); s === site ? show(null) : travel(s); };
    p.onclick = () => { audio.do('tap'); goal = s === site ? null : s; mapSheet(); }; pins.append(p); list.append(d);
  });
  const c = $('chart'); if (opened) c.scrollLeft = c.scrollWidth * bx / 100 - c.clientWidth / 2;          // on a phone the chart slides: start at the canoe
}
function travel(s) { $('fade').classList.add('on'); audio.do('paddle'); setTimeout(() => { save.hour = min(save.hour + hypot(s.site.x - me.x, s.site.z - me.z) / 2600, s.until - .5 > save.hour ? s.until - .5 : save.hour); if (site) leave(); me.twist = 0; me.x = s.site.x; me.z = s.site.z; me.a = facing(s.site); me.v = 0; show(null); fishHere(s); snapCam = true; setTimeout(() => $('fade').classList.remove('on'), 250); }, 600); }
// The tackle box: the whole box first, then whichever tray you take out of it.
let inTray = 'whole';
const suited = (have, at) => at && save.pace !== 'sporting' ? picks(have.filter(l => l.tray !== 'bait' || box.left[l.id]), at) : new Set();          // the gold dots
function tieUI() { const l = rig(), b = $('bTie'); b.firstChild.src = picture(l.id); b.lastChild.textContent = l.tray === 'bait' ? box.left[l.id] : ''; b.setAttribute('aria-label', `Tackle box. On the line: ${l.name}`); document.body.classList.toggle('gift', gifts() > 0); }
function fishedHere() { const s = site || here(); if (!s) return null; const q = s.site, p = rises.length && site ? rises : [{ x: lerp(q.x, q.tx, .7), z: lerp(q.z, q.tz, .7) }], a = waterAt(q.x, q.z, q); a.depth = p.reduce((t, r) => t + holds(bottom(r.x, r.z)), 0) / p.length; a.bottom = p.reduce((t, r) => t + bottom(r.x, r.z), 0) / p.length; a.name = s.wild ? '' : q.name; return a; }
const skyWord = h => h < 8.5 ? 'low morning light' : h > 17 ? 'low evening light' : 'the sun up high';
function boxSheet(to = inTray) {
  if (to !== inTray || to === 'whole') audio.do(to === 'whole' ? 'latch' : 'dial'); inTray = to; if (!save.seen.box) save.seen.box = 1; const at = fishedHere(), have = owned(box.packs), whole = to === 'whole', best = suited(have, at);
  $('trays').innerHTML = ''; for (const [k, n] of [['whole', 'The box'], ...Object.entries(TRAYS)]) { const b = document.createElement('button'); b.textContent = n; b.className = (k === to ? 'on' : '') + (have.some(l => l.tray === k && best.has(l)) ? ' suits' : ''); b.onclick = () => { feel.do('tap'); boxSheet(k); }; $('trays').append(b); }
  $('whole').hidden = !whole; $('tray').hidden = whole; if (whole) return wholeBox(have);
  $('place').textContent = at ? `${at.name ? at.name + ': a' : 'A'}bout ${round(at.bottom)} feet deep, with ${skyWord(save.hour)}` : 'Tap one to tie it on. Out at a fishing spot, a gold dot marks what suits it.';
  $('cells').innerHTML = ''; $('cells').className = have.filter(l => l.tray === to).length < 7 ? 'few' : ''; for (const l of have.filter(l => l.tray === to)) { const b = document.createElement('button'), left = box.left[l.id], none = to === 'bait' && !left; b.className = 'cell' + (l.id === box.tied ? ' on' : '') + (best.has(l) ? ' suits' : '') + (none ? ' none' : ''); b.innerHTML = `<img src="${picture(l.id)}" alt=""><span>${l.name}</span>${to === 'bait' ? `<em>${left ? left + ' left' : 'More in the morning'}</em>` : ''}`; if (!none) b.onclick = () => { box.tied = l.id; store(); tieUI(); boxSheet(to); audio.do('tie'); feel.do('good'); }; else b.disabled = true; $('cells').append(b); }
  const l = rig(), t = box.taken[l.id], d = $('tied'); d.querySelector('img').src = picture(l.id); d.querySelector('h3').textContent = `On your line: ${l.name.toLowerCase()}`; d.querySelector('.n').textContent = l.note; d.querySelector('.v').textContent = [at && save.pace !== 'sporting' ? verdict(l, at, best.has(l)) + '.' : '', t ? `${t.n} fish on it so far, the best ${lbs(t.lb)}.` : ''].join(' ').trim();
}
function wholeBox(have) {
  $('pic').innerHTML = drawBox(box.packs); for (const k in SPOT) { const b = document.createElement('button'), [x, y, w, h] = SPOT[k]; b.style.cssText = `left:${x}%;top:${y}%;width:${w}%;height:${h}%`; b.className = 'slot ' + k; b.innerHTML = `<b>${TRAYS[k]}</b>`; b.onclick = () => { feel.do('tap'); boxSheet(k); }; $('pic').append(b); }
  const n = landedAll(), due = gifts(), next = EARN[box.packs.length + max(0, due)], from = EARN[box.packs.length + max(0, due) - 1] || 0, u = $('ups'), full = box.packs.length >= EARN.length, lures = have.filter(l => l.tray !== 'bait').length;
  u.innerHTML = `<h3>${full ? 'Your box is full' : due > 0 ? due > 1 ? `Choose ${due} upgrades` : 'Choose an upgrade' : 'Add to your box'}</h3><p>${lures} lures and ${have.length - lures} kinds of bait.${full ? ' That’s every tray there is.' : ''}</p>` + (next ? `<div class="bar"><i style="width:${clamp((n - from) / (next - from), 0, 1) * 100}%"></i></div><p class="t">${next - n} more fish to ${due > 0 ? 'another' : 'your next'} upgrade</p>` : '');
  for (const k in PACKS) { const p = PACKS[k], got = box.packs.includes(k), d = document.createElement('div'); d.className = 'pack' + (got ? ' got' : ''); d.innerHTML = `<div><b>${p.name}</b><p>${got ? 'In your box' : p.note}</p></div>`; if (!got && due > 0) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Add it'; b.onclick = () => { box.packs.push(k); if (k === 'cooler') restock(); store(); tieUI(); boxSheet('whole'); audio.do('land'); feel.do('land'); }; d.append(b); } u.append(d); }
}
$('bBox').onclick = $('bTie').onclick = () => { if (['paddle', 'ready'].includes(mode)) show('box'); }; $('bUse').onclick = () => show(null);
let page = 'fish';
$('tabFish').onclick = () => { page = 'fish'; audio.do('tap'); bookSheet(); }; $('tabBird').onclick = () => { page = 'birds'; audio.do('tap'); bookSheet(); };
function bookSheet() {
  $('tabFish').className = page === 'fish' ? 'on' : ''; $('tabBird').className = page === 'birds' ? 'on' : ''; $('plates').hidden = $('logT').hidden = $('log').hidden = page !== 'fish'; $('roost').hidden = $('roostN').hidden = page === 'fish';
  if (page === 'birds') { $('roost').innerHTML = ''; $('roostN').textContent = `${WINGED.filter(k => save.birds[k]).length} of ${WINGED.length} birds photographed`; for (const k of WINGED) { const o = BIRDS[k], b = save.birds[k], d = document.createElement('div'); d.className = 'photo' + (b ? '' : ' none'); d.innerHTML = `<div class="pic"></div><strong>${o.name}</strong>${b ? starRow(b.stars) + `<p>Day ${b.day}, ${clock(b.hour)}${b.doing ? ', ' + b.doing : ''}. ${b.score} out of 100.</p>` : '<p class="best">Not photographed yet</p>'}<p>${o.note}</p><p class="where">Seen on ${haunts(k)}.</p>`; { const im = new Image(), own = b && album[k]; im.alt = own ? o.name : ''; im.src = own || outline(renderer, k); d.firstChild.append(im); } $('roost').append(d); } return; }
  $('plates').innerHTML = ''; for (const k of KINDS) { const d = document.createElement('div'), pl = document.createElement('div'), b = save.best[k], n = save.count[k] || 0; plateOf(k, pl, !!n); d.append(pl); d.insertAdjacentHTML('beforeend', (n ? `<p class="best">Best: ${lbs(b.lb)}, ${inches(b.len)}</p><p>Caught ${n}. ${FISH[k].note}</p>` : `<p class="best">Not caught yet</p><p>${FISH[k].note}</p>`) + `<p class="where">Lives in ${lives(k)}.</p>`); $('plates').append(d); }
  $('logT').hidden = $('log').hidden = !save.log.length; $('log').innerHTML = save.log.slice(0, 16).map(e => `<li>Day ${e.day}, ${clock(e.hour)}: ${FISH[e.kind].name}, ${lbs(e.lb)}, ${e.at}${BY[e.on] ? `, on ${called(BY[e.on])}` : ''}</li>`).join('');
}
function optSheet() { $('pace').innerHTML = ''; for (const k in PACE) { const b = document.createElement('button'); b.textContent = PACE[k].name; b.className = k === save.pace ? 'on' : ''; b.onclick = () => { save.pace = k; store(); audio.do('tap'); optSheet(); }; $('pace').append(b); } $('paceNote').textContent = pace().note; $('tFeel').textContent = `Vibration: ${save.feel ? 'on' : 'off'}`; $('tFeel').className = save.feel ? 'on' : ''; for (const k of ['music', 'sound']) slide(k); }
$('tFeel').onclick = () => { save.feel = feel.on = !save.feel; feel.do('good'); store(); optSheet(); };
function slide(k, to, done) {                                      // one volume slider: show it, or move it to a new level
  if (to !== undefined) { save[k + 'Vol'] = audio.level[k] = clamp(round(to * 20) / 20, 0, 1); audio.apply(); if (done) { store(); if (k === 'sound') setTimeout(() => audio.sing('cheer', 0, .5), 160); } }
  const v = round(save[k + 'Vol'] * 100), r = $(k + 'Vol'); r.value = v; r.style.setProperty('--at', v / 100); r.setAttribute('aria-valuetext', v ? `${v} percent` : 'Off'); $(k + 'At').textContent = v ? `${v}%` : 'Off';
}
for (const k of ['music', 'sound']) { const r = $(k + 'Vol'); r.oninput = () => slide(k, r.value / 100); r.onchange = () => slide(k, r.value / 100, true); $(k + 'Less').onclick = () => slide(k, save[k + 'Vol'] - .1, true); $(k + 'More').onclick = () => slide(k, save[k + 'Vol'] + .1, true); }
for (const b of document.querySelectorAll('.shut')) b.onclick = () => show(null);
// Full screen. Safari on an iPad leaves it on any swipe down, which is how you cast, and an iPhone hasn't got it, so there we show the way to the Home Screen instead.
{ const b = $('bFull'), root = document.documentElement, apple = navigator.maxTouchPoints > 1 && /Mac|iP/.test(navigator.platform), on = () => !!(document.fullscreenElement || document.webkitFullscreenElement), ask = root.requestFullscreen || root.webkitRequestFullscreen;
  b.hidden = apple ? navigator.standalone === true || matchMedia('(display-mode: standalone)').matches : !ask || !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  b.onclick = async () => { if (apple) return show('full'); try { await (on() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : ask.call(root, { navigationUI: 'hide' })); } catch { hint("This browser won't go full screen", 5); } };
  const mark = () => { document.body.classList.toggle('whole', on()); b.setAttribute('aria-label', on() ? 'Leave full screen' : 'Full screen'); }; for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, mark); }
$('bMap').onclick = () => show('map'); $('bBook').onclick = () => show('book'); $('bSet').onclick = () => show('opts');
$('bRelease').onclick = () => { show(null); mode = 'free'; cast.t = 0; cast.wet = false; cast.go = fish3.position.clone(); audio.do('tap'); };
$('bMain').onclick = () => { const s = here(); if (mode === 'paddle' && s) fishHere(s); else if (mode === 'ready') { settle = true; rising = 0; } };
$('bBack').onclick = () => { if (mode === 'ready') leave(); else if (mode === 'wait') { mode = 'reelin'; cast.t = 0; buttons(); quiet(); } };
// ---------- which stretch of river ----------
// Each one is its own world, so choosing another remembers it and opens the page again there, already on the water.
$('tPlace').textContent = `${HERE.name}, ${HERE.state}`;
function placeSheet() {
  const list = $('places'); list.innerHTML = '';
  for (const [id, p] of Object.entries(PLACES)) { const b = document.createElement('button'), on = id === PLACE; b.className = 'stretch' + (on ? ' on' : ''); b.innerHTML = `<img src="place-${id}.jpg?v=19" alt=""><strong>${p.name}</strong><em>${p.state}</em><span>${p.note}</span><i class="btn">${on ? document.body.classList.contains('title') ? 'Fish here' : 'You are here' : 'Go here'}</i>`; b.onclick = () => { audio.do('tap'); on ? (show(null), document.body.classList.contains('title') && $('go').click()) : goTo(id); }; list.append(b); }
}
function goTo(id) { try { localStorage.setItem('tl-place', id); sessionStorage.setItem('tl-go', '1'); } catch { /* private window: carried in the address instead */ } store(); $('fade').classList.add('on'); audio.do('paddle'); setTimeout(() => { const u = new URL(location.href); u.searchParams.delete('place'); let kept = false; try { kept = localStorage.getItem('tl-place') === id; } catch { /* no storage */ } if (!kept) u.searchParams.set('place', id); if (u.href === location.href) location.reload(); else location.replace(u.href); }, 450); }
$('tGo').onclick = () => { audio.wake(); show('where'); }; $('mGo').onclick = () => { audio.do('tap'); show('where'); };
$('go').onclick = () => { document.body.classList.remove('title'); mode = 'paddle'; if (!save.seen.go) { save.seen.go = 1; hint('Touch and hold the water to paddle that way', 7); setTimeout(() => { if (mode === 'paddle' && !sheet) hint('Tap Chart to see where the fish are, or look for rings and jumping fish', 8); }, 8500); } };
function dusk() { const n = save.today.length, top = save.today.reduce((a, b) => !a || b.lb > a.lb ? b : a, null); $('dT').textContent = `Sundown, day ${save.day}`; $('dP').textContent = n ? `${n} fish today. The best was a ${lbs(top.lb)} ${FISH[top.kind].name.toLowerCase()} from ${top.at}.` : 'No fish today. The river will be there in the morning.'; if (save.birdsToday) $('dP').textContent += ` You added ${save.birdsToday} new ${save.birdsToday > 1 ? 'birds' : 'bird'} to your book.`; show('dusk'); }
$('bDawn').onclick = () => { $('fade').classList.add('on'); setTimeout(() => { if (site) leave(); save.day++; save.hour = DAWN; save.today = []; save.birdsToday = 0; restock(); tieUI(); goal = null; freshSpots(); store(); show(null); setTimeout(() => $('fade').classList.remove('on'), 300); }, 600); };

// ---------- Google account ----------
// The device's own save always comes first. Signed in, a copy goes to the player's account and comes down on their other devices. See tuko-account.js.
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
const packed = () => ({ save: JSON.stringify(sorted({ ...save, hour: clamp(floor(save.hour * 12) / 12, DAWN, DUSK) })), photos: JSON.stringify(sorted(album)) });
const total = s => Object.values(s.count || {}).reduce((a, b) => a + b, 0), open = d => { try { return { ...START, ...JSON.parse(d.save) }; } catch { return START; } };
function adopt(d) {                                              // carry on from the account's progress, without starting the game over
  const s = open(d), b = { tied: 'worm', packs: [], left: {}, taken: {}, ...s.box }; if (mode === 'ready') leave(); if (mode === 'photo') putAway();
  for (const k in save) if (k !== 'box') delete save[k]; for (const k in box) delete box[k]; Object.assign(save, structuredClone(START), s); save.box = Object.assign(box, b); if (!PACE[save.pace]) save.pace = 'easy'; if (!BY[box.tied]) box.tied = 'worm'; try { album = JSON.parse(d.photos) || {}; } catch { album = {}; }
  levels(); tieUI(); if (!site) { goal = null; freshSpots(); checkSpots(); } keep(); store();
}
// Is everything in b also in a? Then a can be kept without asking.
const ahead = (a, b) => a.day >= b.day && KINDS.every(k => (a.count[k] || 0) >= (b.count[k] || 0) && (a.best[k]?.lb || 0) >= (b.best[k]?.lb || 0)) && Object.keys(b.birds).every(k => (a.birds[k]?.score || 0) >= b.birds[k].score) && (b.box?.packs || []).every(k => a.box?.packs?.includes(k));
const HOME = /(^|\.)bytuko\.fun$/.test(location.hostname), framed = (() => { try { return top !== window; } catch { return true; } })();
const acct = (HOME || DEBUG && location.hostname === 'localhost') && !framed ? createAccount({
  app: 'broadlines', read: packed, write: adopt, fresh: d => { const s = open(d); return !total(s) && !Object.keys(s.birds).length && s.day < 2; },
  config: { apiKey: 'AIzaSyDyj8JCrPoTyJ0aBVyftGmAp7RUD9-9UF8', authDomain: HOME ? 'bytuko.fun' : 'fun-by-tuko.firebaseapp.com', projectId: 'fun-by-tuko', storageBucket: 'fun-by-tuko.firebasestorage.app', messagingSenderId: '1017717662779', appId: '1:1017717662779:web:e0ca54e2c124b5c5dea81e' },       // public by design: the database's rules do the guarding
}) : null;
let asked = false, trouble = '';
const tally = d => { const s = open(d), n = total(s), b = Object.keys(s.birds).length; return `Day ${s.day}, ${n} fish, ${b} ${b === 1 ? 'bird' : 'birds'}, ${(s.box?.packs || []).length} tackle box upgrades`; };
function askSave() { asked = true; const c = acct.state.conflict; $('keepHere').lastChild.textContent = tally(c.device); $('keepAcct').lastChild.textContent = tally(c.account); return 'twoSaves'; }
function acctUI() {
  if (!acct) return; const s = acct.state, u = s.user, first = u?.name.split(' ')[0]; $('acct').hidden = false; $('aOut').hidden = !!u || !s.ready; $('aIn').hidden = $('aDelete').hidden = !u; $('tSign').hidden = !!u || !s.ready; $('tWho').hidden = !u && !trouble;
  const say = trouble || { saved: 'Your progress is saved.', error: 'Couldn’t reach your account. Your progress is safe on this device, and it will try again.', conflict: 'This device and your account have different progress.' }[s.status] || 'Saving your progress…';
  $('tWho').textContent = u ? s.status === 'error' || trouble ? say : `Signed in as ${first || u.email}` : trouble; $('aWho').textContent = u ? `Signed in as ${u.name || u.email}` : ''; $('aState').textContent = say; $('aPick').hidden = s.status !== 'conflict';
}
if (acct) {
  onStore = () => acct.changed();
  acct.on(s => {
    if (s.user) trouble = ''; const c = s.conflict; if (!c) asked = false;
    else { const a = open(c.device), b = open(c.account); if (ahead(a, b)) return void setTimeout(() => acct.keep('device')); if (ahead(b, a)) return void setTimeout(() => acct.keep('account')); if (!asked && !sheet && ['title', 'paddle', 'ready'].includes(mode)) show(askSave()); }
    acctUI();
  });
  const signIn = () => { trouble = ''; audio.wake(); acct.signIn().catch(e => { console.warn(e); trouble = 'Google sign-in didn’t work just now. You can keep playing and try again later.'; acctUI(); $('aOut').lastChild.textContent = trouble; }); };
  $('tSign').onclick = $('aSign').onclick = signIn; $('aLeave').onclick = () => acct.signOut(); $('aPick').onclick = () => show(askSave());
  $('aDelete').onclick = () => { if (confirm('Delete your Broad Lines online save and sign out? Progress on this device stays, and your other games aren’t touched.')) acct.deleteSave().then(() => { $('aOut').lastChild.textContent = 'Your online save is deleted. Your progress is still on this device. Signing in again will save it online again.'; }).catch(e => { console.warn(e); trouble = 'That didn’t work. Please try again later.'; acctUI(); }); };
  for (const [id, k] of [['keepHere', 'device'], ['keepAcct', 'account']]) $(id).onclick = () => { acct.keep(k); show(null); };
}

// ---------- touch, mouse and keys ----------
const hold = { id: null, x: 0, y: 0 }, keys = {}; let pullG = null, padG = null;
const H = () => innerHeight, full = p => clamp((H() - p.y0) * .8, H() * .18, H() * LOAD), rodLoad = () => padG ? padG.load : pullG ? clamp((pullG.low.y - pullG.y0) / full(pullG), 0, 1) : 0;
$('game').addEventListener('pointerdown', e => {
  audio.wake(); feel.touch(); if (sheet) return; if (mode === 'fight') return pull(); if (mode === 'strike') return hookSet();
  if (mode === 'photo') return lookDown(e); if (mode === 'guitar') { gazeG ||= { id: e.pointerId, x: e.clientX, y: e.clientY }; try { $('game').setPointerCapture(e.pointerId); } catch { /* lifted already */ } return; }
  if (mode === 'paddle' && hold.id === null) { hold.id = e.pointerId; hold.x = e.clientX; hold.y = e.clientY; }
  if (mode === 'ready' && !pullG && scenery(e)) pullG = { id: e.pointerId, turn: true, x0: e.clientX, y0: e.clientY };         // looking around
  else if (mode === 'ready' && !pullG) { pullG = { id: e.pointerId, x0: e.clientX, y0: e.clientY, low: { x: e.clientX, y: e.clientY }, path: [[e.timeStamp, e.clientX, e.clientY]] }; mode = 'load'; hint(''); $('swipe').classList.remove('on'); }
  try { $('game').setPointerCapture(e.pointerId); } catch { /* pen lifted already */ }
});
$('game').addEventListener('pointermove', e => {
  if (mode === 'photo') return lookMove(e); if (mode === 'guitar') { const g = gazeG; if (g?.id === e.pointerId) { glanceBy((e.clientX - g.x) * perPx() * 1.1, (e.clientY - g.y) * perPx() * 1.1); g.x = e.clientX; g.y = e.clientY; } return; }
  if (e.pointerType === 'mouse') { const c = mode !== 'ready' && !pullG?.turn ? '' : pullG?.turn ? 'grabbing' : !pullG && scenery(e) ? 'grab' : ''; if ($('game').style.cursor !== c) $('game').style.cursor = c; }
  if (e.pointerId === hold.id) { hold.x = e.clientX; hold.y = e.clientY; }
  if (pullG?.id === e.pointerId) { const p = pullG, dx = e.clientX - p.x0;
    if (!p.turn && p.low.y - p.y0 < H() * .03 && abs(dx) > H() * .022 && abs(dx) > 1.5 * abs(e.clientY - p.y0)) { p.turn = true; p.x0 = e.clientX; p.y0 = e.clientY; mode = 'ready'; return; }          // sideways is a look around, down is a cast
    if (p.turn) { const k = sideView() * 2.4 / innerWidth, dy = e.clientY - p.y0; p.x0 = e.clientX; p.y0 = e.clientY; turnBy(dx * k); tiltBy(dy * k); return; }
    p.path.push([e.timeStamp, e.clientX, e.clientY]); if (e.clientY >= p.low.y) { p.low = { x: e.clientX, y: e.clientY }; p.path = [p.path.at(-1)]; } if (p.low.y - e.clientY > H() * .5) release(e); }
});
function release(e) {
  const p = pullG, load = rodLoad(), up = p.low.y - e.clientY; pullG = null; if (up < H() * .04 || p.low.y - p.y0 < H() * .03) { ready(); hint('Pull down first, then swipe up toward a ring', 5); $('swipe').classList.add('on'); return; }
  p.path.push([e.timeStamp, e.clientX, e.clientY]); let v = 0;                                                    // best speed held for at least a tenth of a second, so a twitch doesn't count
  p.path.forEach((q, i) => { const s = p.path.slice(i + 1).find(r => r[0] - q[0] >= 100); if (s) v = max(v, (q[2] - s[2]) / (s[0] - q[0])); }); if (!v) v = up / 100;
  throwLine(load, clamp(up / (H() * SWEEP), 0, 1), clamp((v * 1000 / H() - .3) / (FAST - .3), 0, 1), p.low, { x: e.clientX, y: e.clientY });
}
const up = e => { if (fingers.size) lookUp(e); if (gazeG?.id === e.pointerId) gazeG = null; if (e.pointerId === hold.id) hold.id = null; if (pullG?.id === e.pointerId) { if (pullG.turn) pullG = null; else if (e.type === 'pointercancel') { pullG = null; ready(); } else release(e); } };
for (const t of ['pointerup', 'pointercancel']) $('game').addEventListener(t, up);
addEventListener('pointerup', () => audio.wake()); addEventListener('click', e => { if (e.detail || e.target.id === 'go') e.target.closest?.('button')?.blur(); });          // or Space would press the last button again
 addEventListener('contextmenu', e => e.preventDefault()); for (const t of ['gesturestart', 'dblclick']) addEventListener(t, e => e.preventDefault());
addEventListener('keydown', e => { keys[e.code] = true; if (mode === 'photo' && !sheet && camKey(e)) return; if (mode === 'guitar' && !sheet) return gtrKey(e); if (e.repeat || e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter') && mode !== 'fight' && mode !== 'strike') return; audio.wake(); if (e.code === 'Escape' && sheet && !['catch', 'dusk'].includes(sheet)) return show(null); if (sheet) return; if (e.code === 'Space') { e.preventDefault(); if (mode === 'fight') pull(); else if (mode === 'strike') hookSet(); else if (mode === 'paddle' || mode === 'ready') $('bMain').click(); } if (e.code === 'KeyC' && ['paddle', 'ready'].includes(mode)) takeOut(); if (e.code === 'KeyG' && ['paddle', 'ready'].includes(mode)) pickUp('keys'); if (e.code === 'KeyT' && ['paddle', 'ready'].includes(mode)) show('box'); if (e.code === 'KeyM' && ['paddle', 'ready'].includes(mode)) show('map'); });
addEventListener('keyup', e => { keys[e.code] = false; jam.keyUp(e.code); }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; hold.id = null; });
document.addEventListener('visibilitychange', () => { audio.hush(document.hidden); store(); });

// ---------- game controller ----------
// Left stick paddles. A does the next thing, B steps back, Y opens the chart, the right bumper the tackle box. To cast, pull either stick down and flick it up; lean it to aim.
let picked = null, padIn = null, notch = 0;
const inSheet = () => [...(sheet ? $(sheet) : $('title')).querySelectorAll('button')].filter(b => b.offsetParent);
function pick(b) { picked?.classList.remove('picked'); picked = b; b?.classList.add('picked'); b?.scrollIntoView({ block: 'nearest' }); }
function controller() {
  const p = padIn = feel.read(); if (!p) { if (padG) { padG = null; ready(); } return; } if (p.a || p.b) audio.wake();
  if (sheet || mode === 'title') { const all = inSheet(); if (!all.includes(picked)) pick(all.find(b => !b.classList.contains('shut')) || all[0]); if (p.step) { pick(all[(all.indexOf(picked) + p.step + all.length) % all.length]); feel.do('tap'); } if (p.a) { const b = picked, at = all.indexOf(b); pick(null); b?.click(); if (sheet && !b?.isConnected) pick(inSheet()[at] || null); } else if (p.b) { const x = sheet && (sheet === 'print' ? $('bMore') : $(sheet).querySelector('.shut')); if (x) { pick(null); x.click(); } } return; }
  if (picked) pick(null);
  if (mode === 'fight') { if (p.a) pull(); return; } if (mode === 'strike') { if (p.a) hookSet(); return; }
  if (mode === 'photo') { if (p.b || p.cam) return putAway(); if (p.a) snap(); if (p.up || p.down) dial('shut', p.up ? 1 : -1); if (p.left || p.right) dial('stop', p.right ? 1 : -1); if (p.y3) dial('film', 1); return; }
  if (mode === 'guitar') { if (p.menu) return putDown(); if (p.held[8] && !songKey) songOn(!playAlong); songKey = p.held[8]; if (p.held[6] && !tuneKey) tuneTo(!save.allNotes); tuneKey = p.held[6]; glanceBy(-(p.rx || p.x) * .022, -(p.ry || p.y) * .015); return jam.controller(p.held, p.up ? -1 : p.down ? 1 : 0); }
  if (p.gtr && ['paddle', 'ready'].includes(mode)) return pickUp('pad', p.held); if (p.cam && ['paddle', 'ready'].includes(mode)) return takeOut(); if (p.box && ['paddle', 'ready'].includes(mode)) return show('box');
  if (p.b && (mode === 'ready' || mode === 'wait')) return $('bBack').click();
  if (mode === 'ready' && p.a) $('bMain').click(); if (mode === 'paddle') { if (p.a) $('bMain').click(); if (p.x3) show('book'); if (p.menu) show('opts'); } if (p.y3 && ['paddle', 'ready'].includes(mode)) return show('map');
  if (mode === 'ready' && !pullG && p.cy > .3) { padG = { load: 0, top: 0, t: now }; mode = 'load'; hint(''); $('swipe').classList.remove('on'); }
  if (padG) { const g = padG, y = clamp((p.cy - .2) / .75, 0, 1); if (y >= g.top - .04) { g.top = max(g.top, y); g.t = now; } g.load = g.top; const dt = now - g.t; if (p.cy < -.55) { padG = null; const sp = clamp(1.15 - dt / .32, .1, 1); throwLine(g.load, lerp(.55, 1, sp), sp, null, null, clamp(p.cx, -1, 1) * .42); } else if (dt > .45 && abs(p.cy) < .2) { padG = null; ready(); } }
}

// ---------- the guitar ----------
// Sit down, lay the paddle across the canoe and play. Six chords, three strings, and the river's song to play along with if you like.
let seat = 'paddle', gazeG = null, lap = 0, nod = 0, playAlong = true, songKey = false, tuneKey = false, deckH = 0, deckAt = 0;
// Every note goes through here: how it sounds, how the guitar moves, the buzz in the hand. near: 1 in your own lap, less for someone playing further off.
function perform(e, who = 'me', near = 1) {
  const by = who + e.by; if (!e.on) return audio.rest(by); audio.strum(by, e.notes, near); if (who !== 'me') return;
  const all = e.strings; for (const i of all) guitar.strings[i].wobble = 1; nod = min(1, nod + (all.length > 1 ? .8 : .35)); feel.do('notch', all.length > 1 ? 1 : .5); if (!save.seen.guitar) { save.seen.guitar = 1; store(); hint(''); }
}
const jam = buildGuitarPads($('chords'), $('neck'), e => perform(e));
// In the river's key, where nothing sounds wrong, or tuned like any guitar, with every note there is.
function tuneTo(all, first) { const t = TUNINGS[all ? 'all' : 'key']; jam.tune(t); audio.want(notesIn(t)); $('jam').classList.toggle('all', all); $('jTune').textContent = `Notes: ${all ? 'all' : 'in key'}`; $('jTune').setAttribute('aria-pressed', all); deck(); if (first) return; save.allNotes = all; store(); feel.do('tap'); hint(all ? 'Standard tuning: six strings, open to the fifth fret' : 'Back in the river’s key', 4); }
function pickUp(how = '', down) {
  if (!['paddle', 'ready'].includes(mode)) return; seat = mode; mode = 'guitar'; me.v = 0; hold.id = null; gazeG = null; rising = 0; settle = false; quiet(); $('swipe').classList.remove('on'); buttons(); document.body.classList.remove('busy', 'fishing', 'looking'); document.body.classList.add('guitar');
  songKey = tuneKey = true; tuneTo(!!save.allNotes, true); jam.open(how, down); songOn(audio.level.music > 0 && save.playAlong !== false, true); deck(); deckAt = deckH; audio.do('tap'); feel.do('tap'); hint(!audio.level.sound ? 'Sound Effects is off in Settings, so the guitar is silent' : save.seen.guitar ? '' : 'Tap a chord to strum it, or play the strings. Hold on to let it ring.', 8);
}
function putDown() { if (mode !== 'guitar') return; jam.letAll(); jam.glow(''); audio.song(null); gazeG = null; store(); document.body.classList.remove('guitar'); hint(''); if (seat === 'ready' && site) { document.body.classList.add('fishing'); ready(); } else { mode = 'paddle'; buttons(); } audio.do('tap'); }
function songOn(on, first) { playAlong = on; if (!first) { save.playAlong = on; feel.do('tap'); } audio.song(on ? audio.level.music || .6 : 0); $('jSong').textContent = `River song: ${on ? 'on' : 'off'}`; $('jSong').setAttribute('aria-pressed', on); }
function gtrKey(e) { if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'BUTTON' && ['Space', 'Enter'].includes(e.code)) return; audio.wake(); if (e.code === 'Escape') return putDown(); if (e.code.startsWith('Arrow')) return e.preventDefault(); if (e.repeat ? e.code === 'Space' : jam.key(e.code)) e.preventDefault(); }
function glanceBy(dx, dy) { if (!dx && !dy) return; me.a += dx; me.twist -= dx; if (canoeTo) canoeTo.a += dx; gaze = clamp(gaze + dy, -.3, HIGH); }
function deck() { deckH = mode === 'guitar' ? (innerHeight - $('deck').getBoundingClientRect().top) / innerHeight : deckH; }          // how much of the screen the pads cover
addEventListener('resize', deck); $('bGtr').onclick = $('bGtr2').onclick = () => pickUp(matchMedia('(hover: hover) and (pointer: fine)').matches ? 'keys' : ''); $('jAway').onclick = putDown; $('jTune').onclick = () => tuneTo(!save.allNotes); $('jSong').onclick = () => songOn(!playAlong);
const gE = new THREE.Euler(), gQ = new THREE.Quaternion();
function playing(dt) {
  const on = mode === 'guitar'; if (on) { glanceBy(((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt, ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * dt * .8); jam.glow(audio.chord()); }
  lap = toward(lap, on ? 1 : 0, dt * 2.6); guitar.visible = lap > 0; if (!lap) return; nod *= 1 - ease(7, dt); deckAt = lerp(deckAt, deckH, ease(8, dt)); guitar.ring(dt);
  // it sits just above the pads, whatever the screen: the neck runs off to the left and the top tips up toward you
  const D = 1.02, h = tan(camera.fov * PI / 360) * D, tall = clamp(1.3 - camera.aspect, 0, .8), k = ease2(lap); T.set(h * min(camera.aspect, 1.5) * .3, h * (2 * deckAt - 1) + .1 + sin(now * 1.1) * .004 - nod * .008 - (1 - k) * .5, -D); guitar.scale.setScalar(1 - tall * .25);
  guitar.position.copy(T).applyMatrix4(camera.matrixWorld); guitar.quaternion.copy(camera.quaternion).multiply(gQ.setFromEuler(gE.set(-.82 + nod * .02, 0, 1.44 + nod * .012)));
}

// ---------- the camera ----------
// The canoe holds still while you look round. Drag to look, pinch or use the slider to zoom, tap a bird to centre it.
let from = 'paddle', pitch = 0, zoomTo = 70, zoomBtn = 0, glideA = 0, glideP = 0, taken = -9, printing = false, meterT = 0, callers = [], wasLock = null, lastShot = null; const fingers = new Map(); let pinch = 0, moved = 0;
function takeOut() { if (!['paddle', 'ready'].includes(mode)) return; from = mode; mode = 'photo'; me.v = 0; hold.id = null; pitch = gaze || -.03; gaze = rising = 0; settle = false; glideA = glideP = 0; lens.lock = null; zoomTo = lens.mm = 50; lens.shut = balance(save.hour); quiet(); $('swipe').classList.remove('on'); buttons(); document.body.classList.remove('busy', 'fishing'); document.body.classList.add('camera'); audio.do('dial'); feel.do('tap'); viewfinder(true); hint(save.seen.snap ? '' : 'Drag to look around. Zoom in on a bird, then press the shutter.', 8); }
function putAway() { if (mode !== 'photo') return; document.body.classList.remove('camera'); fingers.clear(); zoomBtn = 0; focus = 0; camera.fov = baseFov; camera.updateProjectionMatrix(); inked.lens(false); hint(''); if (from === 'ready' && site) { document.body.classList.add('fishing'); ready(); } else { mode = 'paddle'; buttons(); } audio.do('tap'); }
function lookDown(e) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) { moved = 0; glideA = glideP = 0; } if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } try { $('game').setPointerCapture(e.pointerId); } catch { /* lifted already */ } }
const perPx = () => camera.fov * PI / 180 / innerHeight;
function lookBy(dx, dy) { me.a += dx; me.twist -= dx; if (canoeTo) canoeTo.a += dx; pitch = clamp(pitch + dy, -.55, 1.05); }
function lookMove(e) {
  const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; moved += abs(dx) + abs(dy);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 20) zoomTo = lens.mm = clamp(lens.mm * d / pinch, WIDE, LONG); pinch = d; return; }
  if (moved < 7) return; const k = perPx() * (lens.lock ? .8 : 1.1); lookBy(dx * k, dy * k);
}
function lookUp(e) { const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; if (one && moved < 7 && mode === 'photo' && e.type === 'pointerup') { glideA = -(e.clientX - innerWidth / 2) * perPx(); const f = frame(); glideP = -(e.clientY - (f.y + f.h / 2)) * perPx(); } }
$('game').addEventListener('wheel', e => { if (mode === 'photo' && !sheet) { e.preventDefault(); zoomTo = clamp(zoomTo * exp(-e.deltaY * .0016), WIDE, LONG); } }, { passive: false });
function dial(what, d) { const n = { stop: STOPS.length, shut: SHUTS.length, film: FILMS.length }[what], v = what === 'film' ? (lens.film + d) % n : clamp(lens[what] + d, 0, n - 1); if (v !== lens[what]) { lens[what] = v; audio.do('dial'); feel.do('notch'); } viewfinder(); }
function camKey(e) { const k = { Space: snap, Enter: snap, Escape: putAway, KeyC: putAway, BracketLeft: () => dial('stop', -1), BracketRight: () => dial('stop', 1), Comma: () => dial('shut', -1), Period: () => dial('shut', 1), KeyF: () => dial('film', 1) }[e.code]; if (!k || e.repeat || e.target.tagName === 'BUTTON' && ['Space', 'Enter'].includes(e.code)) return false; e.preventDefault(); audio.wake(); k(); return true; }
function viewfinder(all) {
  const f = frame(), v = $('vf').style; if (all) { v.left = f.x + 'px'; v.top = f.y + 'px'; v.width = f.w + 'px'; v.height = f.h + 'px'; }
  $('vStop').textContent = 'f/' + STOPS[lens.stop]; const off = meter(save.hour); $('vShut').textContent = '1/' + SHUTS[lens.shut]; $('vLight').textContent = off > .75 ? 'Too bright' : off < -.75 ? 'Too dark' : 'Balanced'; $('vLight').className = abs(off) > .75 ? 'off' : ''; $('film').textContent = FILMS[lens.film]; $('needleEv').style.left = 50 + clamp(off, -2.15, 2.15) * 22 + '%';
}
const vA = V(), centreDir = V();
function shooting(dt) {
  let tx = 0, ty = 0, z = zoomBtn; if (keys.ArrowLeft || keys.KeyA) tx = -1; if (keys.ArrowRight || keys.KeyD) tx = 1; if (keys.ArrowUp || keys.KeyW) ty = 1; if (keys.ArrowDown || keys.KeyS) ty = -1; if (keys.Equal || keys.NumpadAdd) z = 1; if (keys.Minus || keys.NumpadSubtract) z = -1; if (padIn) { tx = padIn.x || tx; ty = -padIn.y || ty; z = -padIn.ry || z; } if (sheet) tx = ty = z = 0;
  const sp = camera.fov * PI / 180 * .75; lookBy(-tx * abs(tx) * sp * dt, ty * abs(ty) * sp * dt); if (glideA || glideP) { const k = ease(6, dt); lookBy(glideA * k, glideP * k); glideA *= 1 - k; glideP *= 1 - k; if (abs(glideA) + abs(glideP) < 1e-5) glideA = glideP = 0; }
  if (z) zoomTo = clamp(zoomTo * exp(z * 1.25 * dt), WIDE, LONG); lens.mm = exp(lerp(Math.log(lens.mm), Math.log(zoomTo), fingers.size === 2 ? 1 : ease(10, dt)));
  // focus follows whatever bird is nearest the brackets
  const f = frame(), H2 = f.y + f.h / 2; let best = null, bd = .17; for (const b of flock.live) { flock.centre(b, vA); const d = vA.distanceTo(camera.position); vA.project(camera); if (vA.z > 1) continue; const x = ((vA.x + 1) / 2 * innerWidth - innerWidth / 2) / f.h, y = ((1 - vA.y) / 2 * innerHeight - H2) / f.h, big = BIRDS[b.kind].size / d / (2 * tan(camera.fov * PI / 360)), q = max(0, hypot(x, y) - big * .45); if (q < bd && big > .015) { bd = q; best = [b, d]; } }
  lens.lock = best?.[0] || null; if (best) lens.focus = lerp(lens.focus, best[1], ease(8, dt)); else { camera.getWorldDirection(centreDir); let d = 90; for (let q = 4; q < 90; q += 2) { const x = camera.position.x + centreDir.x * q, y = camera.position.y + centreDir.y * q, zz = camera.position.z + centreDir.z * q; if (y < 0 || shore(x, zz) > 2 && y < height(x, zz) + 9) { d = q; break; } } lens.focus = lerp(lens.focus, d, ease(4, dt)); }
  if (lens.lock !== wasLock) { if (lens.lock && now > (shooting.beep || 0)) { audio.do('focus'); feel.do('focus'); shooting.beep = now + 1.2; } wasLock = lens.lock; }
  if ((meterT -= dt) < 0) { meterT = .1; $('vf').classList.toggle('lock', !!lens.lock); viewfinder(); $('vMm').textContent = `${round(lens.mm / 5) * 5} mm`; $('zKnob').style.top = (1 - Math.log(lens.mm / WIDE) / Math.log(LONG / WIDE)) * 100 + '%'; }
  // an arrow at the edge of the frame when something calls out of view
  callers = callers.filter(c => (c.t -= dt) > 0 && c.b.root.visible); const c = callers[0], ar = $('caller'); if (c) { flock.centre(c.b, vA); const a = wrap(atan2(-(vA.x - me.x), -(vA.z - me.z)) - me.a), out = abs(a) > atan(tan(camera.fov * PI / 360) * f.w / innerHeight) * .95; ar.setAttribute('class', out ? (a > 0 ? 'l' : 'r') : ''); } else ar.setAttribute('class', '');
}
// light and glass for this frame
const glass = () => { const f = frame(); inked.lens(true, { focus: lens.focus, blur: lens.mm ** 2 / STOPS[lens.stop] / 24000 * f.h / innerHeight, gain: 2 ** (clamp(meter(save.hour), -5, 5) / 2.2), film: lens.film, taps: printing ? 40 : 16, frame: [(f.x + f.w / 2) / innerWidth, 1 - (f.y + f.h / 2) / innerHeight, f.w / innerWidth / 2, f.h / innerHeight / 2] }); };
function snap() {
  if (mode !== 'photo' || sheet || now < taken + .7) return; taken = now; save.shots++; save.seen.snap = 1; hint(''); audio.do('shutter'); feel.do('shutter'); const f = frame(), T = 1 / SHUTS[lens.shut], cv = renderer.domElement, sx = cv.width / innerWidth, sy = cv.height / innerHeight;
  // anything moving smears across the frame for as long as the shutter is open
  const m = measure(renderer, scene, camera, flock.live, flock), view = 2 * tan(camera.fov * PI / 360) * f.h / innerHeight; const shake = .027 * T / view; let blur = shake, moved = 0; if (m) { vA.set(m.b.vx, m.b.vy, m.b.vz); camera.getWorldDirection(centreDir); vA.addScaledVector(centreDir, -vA.dot(centreDir)); const wing = m.b.open > .5 ? BIRDS[m.b.kind].size * 3 : 0; moved = hypot(vA.length(), wing) * T / m.d / view; blur = shake + moved; }
  const w = 1200, h = round(w * f.h / f.w), pic = document.createElement('canvas'), g = pic.getContext('2d'); pic.width = w; pic.height = h; const n = clamp(floor(blur * f.h / 2.5), 1, 12), still = camera.quaternion.clone(); printing = true; for (let i = 0; i < n; i++) { if (i) { for (const b of flock.live) flock.pose(b, T / n); camera.rotateY(.025 * T / n); camera.rotateX(.01 * T / n); camera.updateMatrixWorld(); } render(); g.globalAlpha = 1 / (i + 1); g.drawImage(cv, f.x * sx, f.y * sy, f.w * sx, f.h * sy, 0, 0, w, h); } g.globalAlpha = 1; printing = false; camera.quaternion.copy(still); camera.updateMatrixWorld();
  let r = null; if (m) { const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = m.w; c.height = m.h; q.drawImage(pic, 0, 0, m.w, m.h); r = judge(m, q.getImageData(0, 0, m.w, m.h).data, blur, camera, shake > moved); }
  const fl = $('blink'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); lastShot = { pic, r }; setTimeout(() => { if (mode === 'photo' && !sheet) print(pic, r); }, DEBUG ? 0 : 420); return r;
}
const small = pic => { const c = document.createElement('canvas'), k = 560 / max(pic.width, pic.height); c.width = round(pic.width * k); c.height = round(pic.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, c.width, c.height); let url, q = .8; do url = c.toDataURL('image/jpeg', q); while (url.length > PIC && (q -= .1) > .15); return url; };
// Thirteen pictures and the save have to fit in one online document, so older, bigger ones are made smaller once.
const PIC = 46000, slim = async () => { let n = 0; for (const k in album) if (album[k].length > PIC) { const im = new Image(); im.src = album[k]; try { await im.decode(); album[k] = small(im); n++; } catch { /* leave it */ } } if (n) keep(); };
const starRow = n => `<span class="stars" role="img" aria-label="${n} of 5 stars">${[1, 2, 3, 4, 5].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z"/></svg>`).join('')}</span>`;
function print(pic, r) {
  const o = r && BIRDS[r.kind], old = r && save.birds[r.kind], fresh = r && !old, best = r && (!old || r.score > old.score); if (r) { save.birdsToday = (save.birdsToday || 0) + (fresh ? 1 : 0); if (best) { save.birds[r.kind] = { score: r.score, stars: r.stars, day: save.day, hour: save.hour, doing: r.doing || '' }; album[r.kind] = small(pic); keep(); } store(); }
  const im = $('pPic'); im.width = pic.width; im.height = pic.height; im.getContext('2d').drawImage(pic, 0, 0); $('pName').textContent = o ? o.name : 'No bird in this one'; $('pLatin').textContent = o ? o.latin : ''; $('pStars').innerHTML = r ? starRow(r.stars) : '';
  $('pNew').textContent = !r ? '' : fresh ? 'New in your bird book' : best ? `Your best yet. The old one scored ${old.score}.` : `Your best scored ${old.score}`; $('pTip').textContent = r ? r.tip : 'Listen for a call, watch for movement, and zoom in until the brackets turn gold.';
  $('pBars').innerHTML = r ? [['view', 'Clear view'], ['framing', 'Framing'], ['exposure', 'Light'], ['moment', 'Moment']].map(([k, t]) => `<div><span>${t}</span><i><b style="width:${round(r.parts[k] * 100)}%"></b></i></div>`).join('') + `<p class="score">${r.score} out of 100</p>` : ''; show('print'); if (r && r.stars >= 4) { audio.do('land'); feel.do('land'); }
}
async function saveCopy() { const pic = lastShot?.pic; if (!pic) return; const blob = await new Promise(r => pic.toBlob(r, 'image/jpeg', .92)), name = `${(lastShot.r ? BIRDS[lastShot.r.kind].name : 'Broad River').toLowerCase().replace(/[^a-z]+/g, '-')}.jpg`, file = new File([blob], name, { type: 'image/jpeg' }); try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }
$('bCam').onclick = $('bCam2').onclick = takeOut; $('bAway').onclick = putAway; $('bSnap').onclick = snap; $('bMore').onclick = () => show(null); $('bSave').onclick = saveCopy; $('film').onclick = () => dial('film', 1);
for (const [id, k, d] of [['stopD', 'stop', -1], ['stopU', 'stop', 1], ['shutD', 'shut', -1], ['shutU', 'shut', 1]]) $(id).onclick = () => dial(k, d);
for (const [id, d] of [['zIn', 1], ['zOut', -1]]) { const b = $(id); b.onpointerdown = e => { zoomBtn = d; try { b.setPointerCapture(e.pointerId); } catch { /* lifted already */ } }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { zoomBtn = 0; }; }
{ const t = $('zTrack'), set = e => { const r = t.getBoundingClientRect(); zoomTo = clamp(WIDE * (LONG / WIDE) ** (1 - (e.clientY - r.top) / r.height), WIDE, LONG); }; let on = false; t.onpointerdown = e => { on = true; set(e); try { t.setPointerCapture(e.pointerId); } catch { /* lifted already */ } }; t.onpointermove = e => { if (on) set(e); }; t.onpointerup = t.onpointercancel = () => { on = false; }; }
addEventListener('resize', () => { if (mode === 'photo') viewfinder(true); });
const world = { ring: (x, z, w) => water.ring(x, z, w), splash: (x, z, k) => { drops.splash(x, z, k); if (hypot(x - me.x, z - me.z) < 45) audio.do('plop'); },
  call(b) { const d = hypot(b.x - me.x, b.z - me.z); if (d > 75 || mode === 'title' || sheet) return; const a = wrap(atan2(-(b.x - me.x), -(b.z - me.z)) - me.a); audio.sing(b.act?.name === 'drum' ? 'drum' : BIRDS[b.kind].call, -sin(a), clamp(1 - d / 75, 0, 1) ** 1.5 * (mode === 'photo' ? 1 : .8)); if (mode === 'photo') { callers = callers.filter(c => c.b !== b); callers.unshift({ b, t: 3 }); } } };

// ---------- every frame ----------
const off = s => hypot(s.site.x - me.x, s.site.z - me.z), quietNow = w => !spots.some(s => s.site === w.site);
const here = () => spots.find(s => off(s) < 17) || wilds.reduce((a, w) => off(w) < (a ? off(a) : 13) && quietNow(w) ? w : a, null);
let wasHere = null;
function paddling(dt) {
  let turn = 0, go = 0; if (hold.id !== null) { turn = clamp((hold.x / innerWidth - .5) * 2.4, -1, 1); go = 1 - abs(turn) * .55; }
  if (keys.ArrowLeft || keys.KeyA) turn = -1; if (keys.ArrowRight || keys.KeyD) turn = 1; if (keys.ArrowUp || keys.KeyW) go = 1; else if ((keys.ArrowDown || keys.KeyS)) go = -.35; else if (turn && hold.id === null) go = max(go, .25);
  if (padIn) { if (padIn.x || padIn.turn) turn = padIn.turn || padIn.x; if (padIn.y || padIn.go) go = padIn.go || max(-.35, -padIn.y); else if (turn && padIn.x) go = max(go, .25); }
  if (sheet) turn = go = 0; me.turn = lerp(me.turn, turn, ease(2.6, dt)); me.v = lerp(me.v, go * TOP_SPEED, ease(go ? .75 : .5, dt)); me.a = wrap(me.a - me.turn * dt * .72);
  if (me.twist) { const d = wrap(me.twist) * ease(3.2, dt); me.a = wrap(me.a + d); me.twist = abs(me.twist) < .004 ? 0 : wrap(me.twist) - d; }      // face the bow again
  const way = me.a + me.twist; let x = me.x - sin(way) * me.v * dt, z = me.z - cos(way) * me.v * dt; const s = shore(x, z);
  if (s > -2.2) { const gx = shore(x + 1, z) - shore(x - 1, z), gz = shore(x, z + 1) - shore(x, z - 1), l = hypot(gx, gz) || 1, k = s + 2.2; x -= gx / l * k; z -= gz / l * k; if (me.v > 2.5) { audio.do('bump'); feel.do('bump'); } me.v *= 1 - min(1, dt * 4); }
  for (const [rx, rz, rs] of ROCKS) { const dx = x - rx, dz = z - rz, r = rs * 1.15 + .75; if (abs(dx) < r && abs(dz) < r) { const l = hypot(dx, dz) || 1; if (l < r) { x = rx + dx / l * r; z = rz + dz / l * r; if (me.v > 2.5) { audio.do('bump'); feel.do('bump'); } me.v *= 1 - min(1, dt * 3); } } }
  if (abs(x) > END) { x = sign(x) * END; if (me.v > .5 && now > (paddling.said || 0)) { call(HERE.lake ? 'This is the end of the lake' : 'Too shallow past here', 'Turn back toward the landing', 3); paddling.said = now + 6; } }
  me.x = x; me.z = z;
  const working = go !== 0 || abs(turn) > .1; const before = stroke; atWork = working || stroke % 1 > .02; if (atWork && set()) stroke += dt * .72; if (floor(before) !== floor(stroke)) { side = me.turn < -.25 ? 1 : me.turn > .25 ? -1 : floor(stroke) % 6 < 3 ? 1 : -1; if (!working) stroke = floor(stroke); } if (working && before % 1 < .18 && stroke % 1 >= .18) { audio.do('paddle'); feel.do('paddle'); const c = cos(me.a), n = sin(me.a); water.ring(me.x + c * side * .8 - n * .4, me.z - n * side * .8 - c * .4, .9); }
  const h = here(); if (h && h !== wasHere) feel.do('near'); wasHere = h; buttons(h && !sheet ? 'Fish here' : '', '');
}
const ease2 = x => x * x * (3 - 2 * x), bladeX = V(), poseA = V(), poseB = V(), up3 = V(0, -1, 0), q0 = new THREE.Quaternion();
// The paddle. swing: which side it's on, 1 right to -1 left, passing over the bow in between. idle: 0 working, 1 laid across the boat.
let swing = 1, idle = 1, atWork = false; const set = () => idle < .02 && abs(swing - side) < .02, toward = (v, to, d) => v < to ? min(to, v + d) : max(to, v - d), restA = V(-.25, .42, .25), restB = V(.72, .37, -.95);
function movePaddle(dt) {
  const p = canoe.paddle; p.visible = stand < .4 && mode !== 'photo'; const t = stroke % 1;        // (it lies across the canoe while you play the guitar)
  if (atWork) { idle = toward(idle, 0, dt * 3); if (!idle) swing = toward(swing, side, dt * 3.6); } else { swing = toward(swing, 1, dt * 3.6); if (swing === 1) idle = toward(idle, 1, dt * 1.8); } atWork = false;
  const wet = t < .16 ? 0 : t < .62 ? sin((t - .16) / .46 * PI) ** .9 : 0, f = t < .16 ? 0 : t < .62 ? (t - .16) / .46 : 1 - ease2((t - .62) / .38), s = sin(swing * PI / 2), over = 1 - s * s, tall = clamp(1.5 - camera.aspect, 0, 1), z = lerp(-.55, .5 - tall * .35, f) - tall * .85;          // a tall screen sees less to the sides, so reach further ahead
  poseA.set(s * .45, .98 - over * .24, z * (.45 + tall * .4) + .28); poseB.set(s * (.89 - wet * .1 - tall * .08), .2 - wet * .54 + over * .62, z - .35 - over * .2);
  const k = ease2(idle); poseA.lerp(restA, k); poseB.lerp(restB, k); const arc = sin(idle * PI) * .16; poseA.y += arc; poseB.y += arc;
  p.position.copy(poseA); poseB.sub(poseA).normalize(); p.quaternion.setFromUnitVectors(up3, poseB); p.position.y += canoe.blocks(poseA, poseB, bladeX.set(1, 0, 0).applyQuaternion(p.quaternion));
}

let snapCam = true; const eye = V(), look = V(), R = V(), F = V(), T = V(), tip = V();
function seeing(dt) {
  const s = ['title', 'paddle', 'guitar'].includes(mode) || mode === 'photo' && from === 'paddle' ? 0 : 1; stand = snapCam ? s : lerp(stand, s, ease(2.4, dt)); const b = sin(now * 1.1) * .012 + sin(now * .7) * .01;
  canoe.position.set(me.x, b, me.z); canoe.rotation.set(sin(now * .8) * .006 - me.v * .0015, me.a + me.twist, sin(now * 1.3) * .012 + me.turn * .035);
  if (mode === 'photo') {
    F.set(-sin(me.a) * cos(pitch), sin(pitch), -cos(me.a) * cos(pitch)); eye.set(me.x, 1.45 + b * .8, me.z); const sway = .0011; look.copy(eye).add(F); look.x += sin(now * .83) * sway; look.y += sin(now * 1.17) * sway; look.z += cos(now * .71) * sway; camera.position.lerp(eye, snapCam ? 1 : ease(7, dt)); camera.lookAt(look.sub(eye).add(camera.position)); const f = frame(), v = fovOf(lens.mm) * PI / 360; camera.fov = 2 * atan(tan(v) * innerHeight / f.h) * 180 / PI; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); setLens(camera.fov); snapCam = false; return;
  }
  const back = lerp(1.5, .25, stand), hgt = lerp(1.0, 1.72, stand), ti = mode === 'title'; F.set(-sin(me.a), 0, -cos(me.a)); eye.set(me.x, hgt + b * 1.4 + (ti ? .25 : 0), me.z).addScaledVector(F, -.25); { const way = me.a + me.twist; eye.x += sin(way) * (back - .25); eye.z += cos(way) * (back - .25); }       // the seat is in the stern, whichever way you look
  look.copy(eye).addScaledVector(F, 10); look.y = eye.y - lerp(.75, 1.75, stand); if (ti) { look.addScaledVector(R.set(F.z, 0, -F.x), 1.4 * cos(now * .05) + 1.6); look.y += .9; }
  focus = lerp(focus, mode === 'fight' ? 1 : 0, ease(1.8, dt)); if (cast) { look.lerp(T.set(cast.x, .6, cast.z), .3 * focus); }      // lean in on a hooked fish
  const far = cast ? clamp((hypot(cast.x - me.x, cast.z - me.z) - 5) / 14, 0, 1) : 0, fov = baseFov * (1 - focus * lerp(.1, .48, far)); if (abs(fov - camera.fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.position.copy(eye); camera.lookAt(look); camera.rotateY(focus * sideView() * .26); if (gaze) camera.rotateX(gaze); camera.updateMatrixWorld(); setLens(camera.fov); snapCam = false;       // the turn keeps the fish clear of the reeling bar
}
function tackle(dt) {
  lure.visible = false; const hooked = !afloat() && rig().tray !== 'bait';
  const vis = stand > .55 && !['card', 'photo', 'guitar'].includes(mode), kz = tan(camera.fov * PI / 360) / tan(baseFov * PI / 360); rod.visible = line.visible = reel.visible = vis; reach3();
  if (mode === 'card') { line.visible = true; fish3.localToWorld(T.set(-.445, -.012, 0)); tip.set(T.x, T.y, T.z).addScaledVector(up3, -3); for (let i = 0; i < 26; i++) lineP[i].lerpVectors(tip, T, i / 25); line.draw(lineP, () => .0014); if (hooked) showLure(T, .15, true); }
  if (!vis) { float.visible = false; return; }
  const load = mode === 'load' ? rodLoad() : 0; let a = .82, y = 0; if (mode === 'load') a = lerp(.95, 1.75, load); if (mode === 'fly') a = lerp(.35, .55, cast.t); if (mode === 'wait') a = .62; if (mode === 'strike') a = .5; if (mode === 'fight') a = 1.02 + bout.pull * .16; if (mode === 'lift') a = 1.15; if (mode === 'reelin') a = .75;
  rodA = lerp(rodA, a, ease(mode === 'fly' ? 26 : 9, dt)); bend = lerp(bend, mode === 'fight' ? .62 + bout.pull * .3 + sin(now * 9) * .03 : mode === 'lift' ? .55 : mode === 'load' ? load * .25 : mode === 'strike' ? .3 : 0, ease(10, dt));
  const to = cast && mode !== 'fly' ? T.set(cast.x, cast.y || 0, cast.z) : null;
  for (let i = 0; i < 22; i++) { const t = i / 21, L = t * 2.15; F.set((.36 + t * -.12 + y) * kz, (-.4 + sin(rodA) * L - max(0, gaze - .05) * 2.6) * kz, -.7 - cos(rodA) * L); rodP[i].copy(F).applyMatrix4(camera.matrixWorld); }
  if (to) { tip.copy(rodP[21]); R.copy(to).sub(tip).normalize().multiplyScalar(bend * 1.25); for (let i = 0; i < 22; i++) rodP[i].addScaledVector(R, (i / 21) ** 2.4); }
  rod.draw(rodP, (t, d) => kz * lerp(.0085, .0018, t ** .7) * (t < .13 ? 1.5 : 1)); reel.position.copy(rodP[3]).addScaledVector(R.set(0, -1, 0).applyQuaternion(camera.quaternion), .05); reel.quaternion.copy(camera.quaternion); reel.scale.setScalar(kz); if (mode === 'fight' ? bout.pull > .1 : mode === 'reelin') reel.arm.rotation.x -= dt * 16;
  tip.copy(rodP[21]); if (fish3.visible && mode !== 'free') fish3.localToWorld(T.set(-.445, -.012, 0)); else if (cast && mode !== 'free') T.set(cast.x, (cast.y || 0) + .08, cast.z); else T.copy(tip).add(V(0, -.75 + sin(now * 1.7) * .02, 0)); float.visible = afloat() && mode !== 'fight' && mode !== 'lift';
  if (mode === 'fight' || mode === 'lift') { if (hooked) showLure(T, .15 * (mode === 'fight' ? 1 + clamp((bout.d - 4) / 13, 0, 1) * 1.5 : 1), true); } else if (!cast || ['fly', 'free'].includes(mode)) { const s = cast && mode === 'fly' ? 1 + cast.d * .035 : 1; showLure(afloat() ? F.copy(T).add(R.set(0, -.13 * s, 0)) : T, (afloat() ? .2 : .32) * s, true); } else if (!afloat() && (rig().run === 'top' && mode === 'wait' || mode === 'reelin' || mode === 'wait' && cast.t < .35)) showLure(F.copy(T).add(R.set(0, -.02, 0)), .46 * (1 + cast.d * .07), false);
  float.position.copy(T); float.position.y -= .08; float.scale.setScalar(cast && mode !== 'free' ? 1 + cast.d * .035 : .55);
  const sag = !cast || mode === 'free' ? 0 : mode === 'fight' || mode === 'lift' ? .02 : mode === 'fly' ? -.6 * (1 - cast.t) : mode === 'reelin' ? .1 : min(1.1, tip.y * (afloat() ? .55 : .3)); for (let i = 0; i < 26; i++) { const t = i / 25; lineP[i].lerpVectors(tip, T, t); lineP[i].y = max(cast ? .02 : -9, lineP[i].y - sin(t * PI) * sag); } line.draw(lineP, (t, d) => max(.0011, d * .00062));
}
// While the rod is loading, a line on the water shows how far this cast can go.
function reach3() {
  const on = mode === 'load' && rodLoad() > .02; arc.visible = on; $('reach').classList.toggle('on', on); if (!on) { notch = 0; return; }
  const d = reach(rodLoad(), 1), wideA = min(.5, sideView() - .13); for (let i = 0; i < 41; i++) { const a = me.a + (i / 20 - 1) * wideA; arcP[i].set(me.x - sin(a) * d, .06, me.z - cos(a) * d); } arc.draw(arcP, (t, q) => q * .0016);
  const n = round(d * FT / 5) * 5, t = `${n} ft`; if (n !== notch) { if (notch) feel.do('notch', .5 + rodLoad()); notch = n; } if ($('reach').textContent !== t) $('reach').textContent = t; pt.copy(arcP[40]).project(camera); $('reach').style.transform = `translate(${(pt.x + 1) / 2 * innerWidth}px,${(1 - pt.y) / 2 * innerHeight}px) translate(-50%,-125%)`;
}
// Signs of life while you paddle: rings over nearby spots, and now and then a small fish clears the water.
const jumpA = { t: 0, x: 0, z: 0, a: 0, h: 0, len: 0 }; let ringT = 0, leapT = 2;
function life(dt) {
  leaper.visible = false; if (jumpA.t > 0) { const j = jumpA, k = 1 - (j.t -= dt) / j.len; if (j.t <= 0) { drops.splash(j.x - cos(j.a) * .9, j.z + sin(j.a) * .9, .8); j.t = 0; } else { leaper.visible = true; leaper.position.set(j.x - cos(j.a) * lerp(-.9, .9, k), sin(k * PI) * j.h - .12, j.z + sin(j.a) * lerp(-.9, .9, k)); leaper.rotation.set(sin(k * 9) * .3, j.a, -cos(k * PI) * .95, 'YXZ'); leaper.swim(dt, { beat: 5, amp: .11, gape: .5 }); } }
  if (mode !== 'paddle' || sheet) return; ringT -= dt; leapT -= dt; if (ringT > 0 && leapT > 0) return;
  const near = [...spots, ...wilds.filter(quietNow)].filter(s => { const d = off(s); return d < 85 && d > 6; }); if (!near.length) { ringT = leapT = .8; return; }
  const s = near.sort((a, b) => off(a) - off(b))[floor(random() * min(3, near.length))].site, k = .45 + random() * .3, x = lerp(s.x, s.tx, k) + (random() - .5) * 5, z = lerp(s.z, s.tz, k) + (random() - .5) * 3; if (shore(x, z) > -1.5) { ringT = .1; return; }
  if (ringT <= 0) { ringT = .5; water.ring(x, z, 2.2); }
  if (leapT <= 0) { leapT = 3 + random() * 4; const len = .85 + random() * .2; Object.assign(jumpA, { t: len, len, x, z, a: me.a + (random() < .5 ? PI : 0) + (random() - .5) * .8, h: .8 + random() * .4 }); const kind = KINDS.reduce((a, b) => (s.like[b] || 0) > (s.like[a] || 0) ? b : a); leaper.set({ kind, len: 15 }); leaper.grow(1 + min(1, hypot(x - me.x, z - me.z) / 60)); drops.splash(x + cos(jumpA.a) * .9, z - sin(jumpA.a) * .9, .6); if (hypot(x - me.x, z - me.z) < 30) audio.do('plop'); }
}
// The catch, held up on the line close by: it hangs, breathes, and every so often thrashes.
const poseP = V(), poseQ = new THREE.Quaternion(), turnQ = new THREE.Quaternion(), poseE = new THREE.Euler(0, 0, 0, 'YXZ');
function holdUp(dt) {
  const f = bout.f, c = cast; c.show = (c.show || 0) + dt; if ((c.kick = (c.kick ?? 1.2) - dt) < -.7) c.kick = 2.2 + random() * 2.6; const wild = c.kick < 0 ? sin(-c.kick / .7 * PI) : 0;
  const th = tan(baseFov * PI / 360), tall = camera.aspect < 1, frac = lerp(tall ? .62 : .44, tall ? .92 : .68, clamp((f.len - 10) / 26, 0, 1)), z = max(.75, fish3.size / (2 * th * camera.aspect * frac));
  poseP.set(sin(now * .9) * .02 * z, z * th * (tall ? .18 : .2), -z).applyMatrix4(camera.matrixWorld); poseE.set(sin(now * 1.3) * .08 + wild * sin(now * 31) * .16, sin(now * .62) * .42 + wild * sin(now * 17) * .2, -.2 + sin(now * 1.1) * .03); poseQ.copy(camera.quaternion).multiply(turnQ.setFromEuler(poseE));
  const k = ease(5.5, dt); fish3.visible = true; fish3.position.lerp(poseP, k); fish3.quaternion.slerp(poseQ, k); fish3.grow(1); fish3.swim(dt, { beat: lerp(.55, 4.6, wild), amp: lerp(.028, .13, wild), curl: sin(now * .8) * .10, gape: max(.12, sin(now * 1.9)) * .55 + wild * .4, gill: max(0, -sin(now * 1.9)) }); fish3.updateMatrixWorld();
  if (random() < dt * (wild ? 34 : 5 * exp(-c.show * .1))) drops.drip(fish3.localToWorld(F.set(.1 + random() * .4, -.1, 0)), wild ? 3 : 1); if (wild && !c.kicked) feel.do('surge', 1); c.kicked = wild > 0;
}
function fishing(dt) {
  for (let i = 0; i < rises.length; i++) { const r = rises[i]; if ((r.t -= dt) < 0) { r.t = 1.1 + random() * .7; water.ring(r.x + (random() - .5) * .5, r.z + (random() - .5) * .5, 1.5); } if (mode === 'ready') { r.out = abs(wrap(atan2(-(r.x - me.x), -(r.z - me.z)) - me.a)) > sideView() - .04 ? r.out + dt : 0; if ((r.life -= dt) < 0 || r.out > .9) rises[i] = rise(r); } }
  if (!cast) return; const c = cast; c.t += dt;
  if (mode === 'fly') { const k = min(1, c.t / c.time); if (!c.a) c.a = [c.x, c.z]; const [x, z] = c.a; c.x = lerp(c.from.x, x, k); c.z = lerp(c.from.z, z, k); c.y = lerp(c.from.y, 0, k) + sin(k * PI) * c.high; if (k >= 1) { c.x = x; c.z = z; c.y = 0; splashdown(); } }
  else if (mode === 'wait') { if (!afloat()) work(c, dt); else c.y = sin(now * 2.2) * .02 - (c.dip = max(0, c.dip - dt * .35)); if (c.t > c.nib && !c.none) { c.nib += .5 + random() * .9; c.dip = .07; water.ring(c.x, c.z, .7); audio.do('nibble'); feel.do('nibble'); } if (c.t > c.wait) { if (c.none) { call('No takers there', 'Reel in and cast at the rings', 3); mode = 'reelin'; c.t = -.6; buttons(); } else strike(); } }
  else if (mode === 'strike') { c.y = -.3; if (c.t % .4 < dt) water.ring(c.x, c.z, 1.5); if (c.t > pace().hook) { call('It got away', afloat() ? 'Tap as soon as the float goes under' : 'Tap as soon as it hits', 2.6); mode = 'reelin'; c.t = -.4; } }
  else if (mode === 'reelin') { c.y = 0; const k = max(0, c.t); const dx = me.x - c.x, dz = me.z - c.z, l = hypot(dx, dz); if (c.t > 0) { const s = min(l, dt * 17); c.x += dx / l * s; c.z += dz / l * s; } if (l < 2.5 && c.t > 0) ready(); }
  else if (mode === 'fight') { const b = bout; b.t += dt; b.pull = max(0, b.pull - dt * 1.6); const v = (1 + b.burst * (sin(b.t * 2.1 + b.wob) + sin(b.t * 3.7) * .7)) / b.sweep; b.pos += b.dir * max(.25 / b.sweep, v) * dt; if (b.pos > 1) { b.pos = 2 - b.pos; b.dir = -1; } if (b.pos < 0) { b.pos = -b.pos; b.dir = 1; }
    $('rider').style.transform = `translateY(${b.pos * $('rail').clientHeight}px) rotate(${b.dir * 9}deg)`;
    const inside = abs(b.pos - b.c) <= b.zone / 2; if (inside && !b.inside) feel.do('range'); b.inside = inside; if (b.dir !== b.was) { if (b.was) feel.do('surge', .7 + b.f.lb * .05); b.was = b.dir; }
    const d = lerp(b.d0, 4.2, b.hits / b.need); b.d = lerp(b.d ?? b.d0, d, ease(1.6, dt)); const a = me.a + sin(b.t * .9 + b.wob) * .22 + sin(b.t * 2.3) * .05, ox = c.x, oz = c.z; c.x = me.x - sin(a) * b.d; c.z = me.z - cos(a) * b.d;
    const grow = 1 + clamp((b.d - 4) / 13, 0, 1) * 1.5, right = (c.x - ox) * cos(me.a) - (c.z - oz) * sin(me.a), to = me.a + (right > 0 ? PI : 0) + sin(b.t * 1.7) * .3; b.yaw = b.yaw === undefined ? to : b.yaw + wrap(to - b.yaw) * ease(5, dt);
    let y = -.035 * fish3.size * grow + sin(b.t * 3) * .03, tilt = sin(b.t * 2.2) * .08, roll = sin(b.t * 3.1) * .22, beat = 2.3 + b.pull * 2.5, amp = .075 + b.pull * .05, gape = b.pull * .5;           // back and fins out of the water
    if (b.jump >= 0) { b.jump += dt / 1.2; const q = min(1, b.jump), up = sin(q * PI); y = up * (1.15 + b.f.lb * .03) * (.7 + grow * .4) - .1; tilt = cos(q * PI) * 1.1; roll = sin(q * 25) * .55 * up; beat = 5.5; amp = .16; gape = 1; if (up > .3) drops.drip(fish3.localToWorld(F.set(.4, 0, 0)), 2); if (b.jump >= 1) { b.jump = -1; audio.do('splash'); feel.do('splash'); drops.splash(c.x, c.z, 1.4); } }
    else if ((b.ring = (b.ring || 0) - dt) < 0) { b.ring = .3; water.ring(c.x, c.z, 1.2); fish3.localToWorld(F.set(.45, 0, 0)); if (random() < .55) drops.splash(F.x, F.z, .3 + b.pull * .4); }
    c.y = y; fish3.visible = true; fish3.grow(grow); fish3.swim(dt, { beat, amp, gape, curl: clamp(wrap(to - b.yaw), -1, 1) * .3, gill: gape * .6 }); fish3.position.set(c.x, y, c.z); fish3.rotation.set(roll, b.yaw, -tilt, 'YXZ'); fish3.updateMatrixWorld(); }
  else if (mode === 'lift') { const k = min(1, c.t / 1.25), e = k * k * (3 - 2 * k), a = me.a + .12 * (1 - e), d = lerp(3.8, 1.75, e); c.x = me.x - sin(a) * d; c.z = me.z - cos(a) * d; c.y = lerp(-.2, 1.32, e); fish3.visible = true; fish3.grow(1); fish3.swim(dt, { beat: 4.5, amp: .13, gape: .8, gill: .5 }); fish3.position.set(c.x, c.y - .3 * bout.f.len * .0254, c.z); fish3.rotation.set(sin(c.t * 19) * .25 * (1 - e * .6), me.a + sin(c.t * 7) * .25 * (1 - e), -1.1 * e, 'YXZ'); fish3.updateMatrixWorld(); drops.drip(fish3.localToWorld(F.set(.45, 0, 0)), random() < .4 ? 2 : 0); if (k >= 1 && c.t > 1.4) landed(); }
  else if (mode === 'free') {                                             // back over the side, a splash, and away
    const t = c.t, rx = cos(me.a), rz = -sin(me.a), fx = -sin(me.a), fz = -cos(me.a), k = min(1, t / .55), far = max(0, t - .55), run = 2.6 + far * 1.1 + far * far * 1.7, sx = me.x + fx * run - rx * (.5 + far * .8), sz = me.z + fz * run - rz * (.5 + far * .8); fish3.visible = t < 2.5; fish3.swim(dt, { beat: far ? 3.4 : 5, amp: .1, gape: far ? 0 : .5 }); fish3.grow(1);
    if (k < 1) { fish3.position.set(lerp(c.go.x, sx, k), lerp(c.go.y, -.05, k) + sin(k * PI) * .22, lerp(c.go.z, sz, k)); poseE.set(0, me.a - 1.25, .35 * k); fish3.quaternion.slerp(poseQ.setFromEuler(poseE), ease(8, dt)); }
    else { if (!c.wet) { c.wet = true; audio.do('splash'); feel.do('splash'); drops.splash(sx, sz, 1.2); } fish3.position.set(sx, -.045 * fish3.size - far * far * .09, sz); poseE.set(0, me.a - 1.25 + sin(far * 3) * .12, 0); fish3.quaternion.slerp(poseQ.setFromEuler(poseE), ease(8, dt)); if ((c.ring = (c.ring || 0) - dt) < 0) { c.ring = .22; water.ring(sx, sz, 1); } }
    fish3.updateMatrixWorld(); if (t > 2.5) ready(); }
}
// Bringing a lure back: topwaters fuss across the surface, everything else swims out of sight and only the line shows.
function work(c, dt) {
  const l = rig(), top = l.run === 'top', steady = ['buzz', 'wobbler', 'prop'].includes(l.shape), d = hypot(c.x - me.x, c.z - me.z), beat = steady ? .32 : 1.15, go = top && !steady ? .55 * max(0, sin(c.t / beat * 2 * PI)) * 1.6 : l.run === 'deep' ? .3 : .5;
  if (d > 4.2) { c.x += (me.x - c.x) / d * go * dt; c.z += (me.z - c.z) / d * go * dt; c.d = d; } c.y = -.05; c.wig = steady ? sin(c.t * 15) * .22 : top ? sin(c.t / beat * PI) * .5 : 0;
  if ((c.ring = (c.ring || 0) - dt) < 0) { c.ring = beat; water.ring(c.x, c.z, top ? steady ? .8 : 1.1 : .5); if (top && !steady && l.shape !== 'frog') drops.splash(c.x, c.z, .14); }
}
const pt = V(); const tags = [0, 1].map(() => { const s = document.createElement('span'); $('marks').append(s); return s; });
function labels() { tags.forEach((s, i) => { const r = rises[i], on = r && (mode === 'ready' || mode === 'load') && !sheet && stand > .8; if (on) { const q = hypot(r.x - me.x, r.z - me.z), k = (q - 2.1) / q; pt.set(lerp(me.x, r.x, k), 0, lerp(me.z, r.z, k)).project(camera); const ft = `${round(hypot(r.x - me.x, r.z - me.z) * FT / 5) * 5} ft`; if (s.textContent !== ft) s.textContent = ft; s.style.transform = `translate(${(pt.x + 1) / 2 * innerWidth}px,${(1 - pt.y) / 2 * innerHeight}px) translate(-50%,0) scale(${clamp(1.42 - q * .027, .85, 1.2)})`; } s.style.opacity = on && pt.z < 1 ? 1 : 0; }); }
let hudT = 0;
function edges() {                                                // iOS can grow the window without saying so, and paints any strip it keeps in the page's own color: use the sky's
  if (shape !== innerWidth + 'x' + innerHeight) dispatchEvent(new Event('resize'));
  const c = '#' + tint.copy(U.uTop.value).lerp(U.uMid.value, .25).getHexString(THREE.LinearSRGBColorSpace); if (c !== edge) document.documentElement.style.backgroundColor = document.body.style.backgroundColor = edge = c;
}
let edge = ''; const tint = new THREE.Color();
function hud(dt) { if ((hudT -= dt) > 0) return; hudT = .12; edges(); $('time').textContent = clock(save.hour); $('day').textContent = `Day ${save.day}`; const s = mode === 'paddle' && goal; $('guide').hidden = !s; if (s) { $('gName').textContent = s.site.name; $('gInfo').textContent = `${round(hypot(s.site.x - me.x, s.site.z - me.z) * 1.0936 / 5) * 5} yards, until ${clock(s.until)}`; $('needle').style.transform = `rotate(${-wrap(aim(s.site.x, s.site.z) - me.a)}rad)`; } }
let frames = 0;
function tick(dt) {
  if (stale) resize(); controller(); now += dt; U.uTime.value += dt; const live = !sheet && mode !== 'title' && !document.body.classList.contains('loading');
  if (live) { save.hour = min(20, save.hour + dt * HOURS_PER_SEC); checkSpots(); if (save.hour >= DUSK && ['paddle', 'ready', 'photo', 'guitar'].includes(mode)) { if (mode === 'photo') putAway(); putDown(); dusk(); } }
  setHour(save.hour); scene.fog.color.copy(U.uLow.value).lerp(U.uMid.value, .3); scene.fog.density = U.uFog.value * .9; hemi.color.copy(U.uAmb.value).lerp(U.uTop.value, .22); sun.color.copy(U.uSunCol.value); sun.position.copy(U.uSunDir.value).multiplyScalar(50); sun.position.y += 12;
  if (canoeTo && live) { const k = ease(1.7, dt); me.x = lerp(me.x, canoeTo.x, k); me.z = lerp(me.z, canoeTo.z, k); me.a += wrap(canoeTo.a - me.a) * k; me.turn *= 1 - k; }
  if (mode === 'title') me.a = aim(HERE.look[0], mid(HERE.look[0]) + HERE.look[1]); if (mode === 'paddle') paddling(dt); turning(dt); tilting(dt); if (mode === 'photo') shooting(dt); if (!sheet) flock.step(dt, me, save.day, save.hour); fish3.visible = false; seeing(dt); if (!sheet) fishing(dt); if (mode === 'card') holdUp(dt); life(dt); tackle(dt); movePaddle(dt); playing(dt); drops.step(dt); labels(); hud(dt);
  water.u.uCanoe.value.set(me.x, me.z, -sin(me.a + me.twist), cos(me.a + me.twist)); audio.tick(dt, max(shoalAt(me.x), PLACE === 'gorge' ? .9 * exp(-(((me.x + 214) / 80) ** 2)) : 0), me.v);
}
function render() { if (mode === 'photo') glass(); scene.updateMatrixWorld(); sift(camera); water.mirror(renderer, scene, camera, [rod, line, arc, reel, canoe.paddle, guitar, drops.m]); const lined = line.visible; line.visible = false; renderer.setRenderTarget(inked.target); renderer.render(scene, camera); inked.show(renderer); if (lined) { line.visible = true; renderer.autoClear = false; renderer.render(line, camera); renderer.autoClear = true; } }      // the line goes on last, with the finest brush
let last = 0;
function loop(t) { requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (raw < .25) pace60(raw); tick(min(.05, raw)); render(); }
// If frames come slowly, try a little less sharpness. If that doesn't make them any quicker, the device is holding the speed down itself (an iPad saving power runs at 30), so put the sharpness back.
const LEAST = .72, beat = []; let trial = 0, calm = 0;          // calm: the frame time it settled at. 0 while still deciding
function pace60(raw) {
  if (++frames < 60) return; beat.push(raw); if (beat.length < 75) return; const typical = beat.sort((a, b) => a - b)[37]; beat.length = 0;
  if (calm) { if (typical > calm * 1.35 && step > LEAST + .01) { calm = 0; trial = typical; } return; }        // warmed up and slowed down: look again
  if (typical < .021) { calm = typical; return; }
  if (step > LEAST + .01) { trial ||= typical; step = max(LEAST, step - .14); stale = true; return; }
  if (typical > trial * .85) { step = 1; stale = true; } calm = typical;
}
// Everything that turns up later (a fish, the lure, the camera's glass) is drawn once behind the loading screen. Otherwise the game stops for a moment the first time each one appears.
function rehearse() {
  showLure(T.set(me.x, 1, me.z - 3), .3, true); guitar.position.set(me.x, 1, me.z - 3); const all = [lure, float, fish3, leaper, rod, line, arc, reel, guitar, drops.m], was = all.map(o => o.visible); all.forEach(o => { o.visible = true; });
  render(); for (const kind of LOCAL) { riderOf(kind); fish3.set({ kind, len: 15 }); renderer.setRenderTarget(inked.target); renderer.render(fish3, camera); } glass(); inked.show(renderer); inked.lens(false); all.forEach((o, i) => { o.visible = was[i]; }); lure.visible = false;
}

// ---------- begin ----------
// Scenery never moves, so its place is worked out once instead of twice a frame. render() does the rest.
const still = build => { const n = scene.children.length; build(); for (const o of scene.children.slice(n)) { o.updateMatrixWorld(true); o.matrixWorldAutoUpdate = false; } }; scene.matrixWorldAutoUpdate = false;
const steps = [() => still(() => scene.add(buildSky())), () => still(() => buildLand(scene)), () => still(() => buildPlants(scene)), () => still(() => { buildRocks(scene); buildLandmarks(scene); }), () => { water = buildWater(); inked = buildInk(camera); scene.add(water.mesh); gulls = buildGulls(scene); flock = new Flock(scene, buildPerches(scene), world); canoe = buildCanoe(); guitar = buildGuitar(); guitar.visible = false; scene.add(canoe, guitar); }, () => { warmFish(); fish3 = buildFish(); leaper = buildFish(); scene.add(fish3, leaper); }, ...NEARBY.map(k => () => warmBirds(k)), () => { resize(); tieUI(); freshSpots(); checkSpots(); tick(.016); rehearse(); tick(.016); render(); }];
(async () => {
  save.hour = clamp(save.hour, DAWN, DUSK); try { await Promise.race([Promise.all(['500 20px "Libre Franklin"', '700 20px "Libre Franklin"', '30px "IM Fell Double Pica"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch { /* fallbacks will do */ }
  for (let i = 0; i < steps.length; i++) { steps[i](); $('load').querySelector('i').style.width = (i + 1) / steps.length * 100 + '%'; if (i < 6 || i % 3 === 0) await new Promise(r => setTimeout(r, 16)); }
  document.body.classList.remove('loading'); document.body.classList.add('title'); slim(); acctUI(); if (acct && !acct.state.user) acct.prepare();       // have Google ready before the tap, or browsers block its window
  try { if (sessionStorage.getItem('tl-go')) { sessionStorage.removeItem('tl-go'); $('go').click(); call(HERE.name, HERE.state, 3.5); } } catch { /* start from the title */ }
  requestAnimationFrame(t => { last = t; loop(t); });
  if (DEBUG) window.G = { PLACE, LOCAL, NEARBY, goTo, mid, half, me, save, box, acct, packed, adopt, ahead, get album() { return album; }, get sheet() { return sheet; }, BY, rig, lure, float, boxSheet, tieUI, match, picks, suited, owned, waterAt, fishedHere, gifts, get card() { return $('cNote').textContent; }, get mode() { return mode; }, get spots() { return spots; }, get rises() { return rises; }, get bout() { return bout; }, get cast() { return cast; }, travel, fishHere, show, SITES, wilds, here, fish3, leaper, jumpA, feel, flock, lens, snap, takeOut, putAway, pickUp, putDown, guitar, audio, lookBy, setZoom(mm) { zoomTo = lens.mm = mm; }, get gaze() { return gaze; }, get pitch() { return pitch; }, set pitch(v) { pitch = v; }, get shot() { return lastShot; }, scene, get site() { return site; }, ratio: () => best * step, pace60, get step1() { return step; }, canoe, get swing() { return swing; }, get idle() { return idle; }, get stroke() { return stroke; }, step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt); render(); }, spotAt(id) { const s = { site: SITES.find(q => q.id === id), from: save.hour, until: 19, len: 4 }; spots[0] = s; return s; }, camera, renderer };
})();
