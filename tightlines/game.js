// Tight Lines: paddle the Broad River, find the fish, cast, set the hook, reel.
import * as THREE from 'three';
import { mid, half, shore, height, shoalAt, SITES, ROCKS, LANDING, END, FT } from './river.js';
import { U, setHour, buildSky, buildWater } from './water.js';
import { buildPlants, buildLand, buildRocks, buildLandmarks, buildGulls, buildCanoe } from './scenery.js';
import { FISH, KINDS, hatch, fight as plan, lbs, inches, drawFish, buildFish } from './fish.js';
import { buildPaint } from './paint.js';
import { drawChart, place } from './chart.js';
import { audio } from './audio.js';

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

// ---------- saved progress ----------
const save = { day: 1, hour: DAWN, best: {}, count: {}, log: [], today: [], pace: 'easy', music: true, sound: true, seen: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem('tl-save'))); } catch { /* first visit */ }
if (!PACE[save.pace]) save.pace = 'easy';
const store = () => { try { localStorage.setItem('tl-save', JSON.stringify(save)); } catch { /* private window */ } };
const pace = () => PACE[save.pace];
audio.on.music = save.music; audio.on.sound = save.sound;

// ---------- scene ----------
THREE.ColorManagement.enabled = false;                          // colours are mixed by eye, like the prints
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, .06, 1200); scene.fog = new THREE.FogExp2(0, .003);
const hemi = new THREE.HemisphereLight(0xffffff, 0x6d6650, 2), sun = new THREE.DirectionalLight(0xffffff, 2); scene.add(hemi, sun);
let water, canoe, gulls, fish3, paint, ratio = min(devicePixelRatio, 2);
function resize() { const w = innerWidth, h = innerHeight; ratio = min(ratio, Math.sqrt(3.4e6 / (w * h))); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 64 : 52; camera.updateProjectionMatrix(); water?.size(w * ratio, h * ratio); paint?.size(floor(w * ratio), floor(h * ratio)); }
addEventListener('resize', resize);

// a camera-facing strip: used for the rod and the line
function strip(n, color) { const g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array(n * 6), 3), c = new Float32Array(n * 6), ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); for (let i = 0; i < n; i++) { const q = new THREE.Color(color(i / (n - 1))); q.toArray(c, i * 6); q.multiplyScalar(.55).toArray(c, i * 6 + 3); } g.setAttribute('position', p); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })), a = V(), b = V(); m.frustumCulled = false; m.visible = false;
  m.draw = (pts, w) => { for (let i = 0; i < n; i++) { a.copy(pts[min(n - 1, i + 1)]).sub(pts[max(0, i - 1)]); b.copy(camera.position).sub(pts[i]); const d = b.length(); a.cross(b).normalize().multiplyScalar(w(i / (n - 1), d)); p.setXYZ(i * 2, pts[i].x + a.x, pts[i].y + a.y, pts[i].z + a.z); p.setXYZ(i * 2 + 1, pts[i].x - a.x, pts[i].y - a.y, pts[i].z - a.z); } p.needsUpdate = true; }; scene.add(m); return m; }
const rod = strip(22, t => t < .13 ? '#c49a68' : t < .16 ? '#d9b45c' : abs((t * 6) % 1 - .5) < .05 ? '#d9b45c' : '#5b2a22'), line = strip(26, () => '#f3efe2');
line.material.depthTest = false; const rodP = Array.from({ length: 22 }, () => V()), lineP = Array.from({ length: 26 }, () => V());
const reel = new THREE.Group(); { const m = new THREE.MeshPhongMaterial({ color: '#8d8a80', shininess: 90, specular: '#ddd8c8', fog: false }), k = new THREE.MeshPhongMaterial({ color: '#39342c', fog: false }); const a = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, .05, 20).rotateZ(PI / 2), m), b = new THREE.Mesh(new THREE.CylinderGeometry(.027, .027, .056, 18).rotateZ(PI / 2), k), arm = reel.arm = new THREE.Group(), h = new THREE.Mesh(new THREE.BoxGeometry(.008, .085, .012), m), kn = new THREE.Mesh(new THREE.CylinderGeometry(.01, .012, .03, 10).rotateZ(PI / 2), k); kn.position.set(.018, .04, 0); arm.add(h, kn); arm.position.x = .036; reel.add(a, b, arm); reel.visible = false; scene.add(reel); }
const float = new THREE.Group(); { const red = new THREE.MeshLambertMaterial({ color: '#b4362c' }), white = new THREE.MeshLambertMaterial({ color: '#f6f0e0' }); float.add(new THREE.Mesh(new THREE.SphereGeometry(.085, 18, 10, 0, 7, 0, PI / 2), red), new THREE.Mesh(new THREE.SphereGeometry(.085, 18, 10, 0, 7, PI / 2, PI / 2), white), new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .22, 8).translate(0, .1, 0), red)); float.visible = false; scene.add(float); }
const drops = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const k = c.getContext('2d'); k.fillStyle = '#fff'; k.beginPath(); k.arc(16, 16, 13, 0, 7); k.fill(); const dot = new THREE.CanvasTexture(c); const N = 90, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3).fill(-50), v = Array.from({ length: N }, () => V()); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#f7f5ea', size: .035, map: dot, transparent: true, opacity: .85, depthWrite: false })); m.frustumCulled = false; scene.add(m); let at = 0; return { m, splash(x, z, k = 1) { for (let i = 0; i < 26 * k; i++) { const a = random() * 7, s = random() * 1.4 * k; p.set([x + cos(a) * .15, .05, z + sin(a) * .15], at * 3); v[at].set(cos(a) * s, 1.2 + random() * 2.4 * k, sin(a) * s); at = (at + 1) % N; } water.ring(x, z, 1.5 * min(1.5, k)); }, step(dt) { for (let i = 0; i < N; i++) if (p[i * 3 + 1] > -1) { v[i].y -= 9 * dt; p[i * 3] += v[i].x * dt; p[i * 3 + 1] += v[i].y * dt; p[i * 3 + 2] += v[i].z * dt; if (p[i * 3 + 1] < 0) p[i * 3 + 1] = -50; } g.attributes.position.needsUpdate = true; } }; })();

// ---------- state ----------
let mode = 'title', sheet = null, now = 0;                       // title, paddle, ready, load, fly, wait, strike, reelin, fight, lift, card
const me = { x: LANDING.x, z: mid(LANDING.x) + 2, a: 0, v: 0, turn: 0, bob: 0 };       // a: heading, 0 looks toward -z
const aim = (x, z) => atan2(-(x - me.x), -(z - me.z));          // heading that faces a point
let spots = [], goal = null, site = null, cast = null, bout = null, rises = [], stroke = 0, side = 1, rodA = .9, bend = 0, stand = 0;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const clock = h => { const m = floor(h * 12 + .001) * 5, H = floor(m / 60); return `${(H + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };

// ---------- words on screen ----------
let callT, hintT;
function call(big, small = '', secs = 2.2) { $('call').textContent = big; if (small) { const s = document.createElement('small'); s.textContent = small; $('call').append(s); } $('call').classList.add('on'); clearTimeout(callT); if (secs) callT = setTimeout(() => $('call').classList.remove('on'), secs * 1000); }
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
    if (s === site) { leave(); call('The fish have moved on', 'Check the chart for a new spot', 4); } else if (s === goal) { goal = null; call(`${s.site.name} has gone quiet`, 'Check the chart for a new spot', 4); }
  }
  gulls.forEach((g, i) => { const s = spots[i]?.site; s ? g.set(lerp(s.x, s.tx, .6), 0, lerp(s.z, s.tz, .6)) : g.set(0, -500, 0); });
}
const likely = s => KINDS.filter(k => (s.like[k] || 0) >= .7 * s.like[likes(s)]).map(k => ({ smallmouth: 'smallmouth', largemouth: 'largemouth', striper: 'stripers' })[k]).join(' and ');
const likes = s => KINDS.slice().sort((a, b) => (s.like[b] || 0) - (s.like[a] || 0))[0];
function draw(s) { const early = save.hour < 8.5 || save.hour > 17, w = KINDS.map(k => (s.like[k] || 0) * (k === 'striper' ? early ? 1.5 : .6 : 1)); let r = random() * w.reduce((a, b) => a + b); return KINDS[w.findIndex(x => (r -= x) < 0)] || likes(s); }

// ---------- fishing ----------
const facing = s => atan2(-(s.tx - s.x), -(s.tz - s.z));
function fishHere(s) { site = s; goal = null; mode = 'ready'; me.v = 0; me.turn = 0; canoeTo = { x: s.site.x, z: s.site.z, a: me.a + wrap(facing(s.site) - me.a) }; rises = []; rises.push(rise()); rises.push(rise()); ready(); }
let canoeTo = null;
function ready() { mode = 'ready'; cast = null; bout = null; quiet(); document.body.classList.remove('busy'); buttons('', 'Paddle on'); if ((save.seen.cast | 0) < 3) { hint('Pull down to load the rod, then swipe up toward the rings'); $('swipe').classList.add('on'); } else hint(''); }
function leave() { mode = 'paddle'; site = null; rises = []; cast = null; canoeTo = null; buttons(); hint(''); $('swipe').classList.remove('on'); document.body.classList.remove('busy'); }
function rise(old) { const s = site.site, a0 = facing(s); let best = null; for (let i = 0; i < 90; i++) { const a = a0 + (random() - .5) * .74, d = 9 + random() * 13, x = s.x - sin(a) * d, z = s.z - cos(a) * d; best = { x, z, d, a, t: random() * 1.2, life: 26 + random() * 22 }; if (shore(x, z) < -1.4 && !ROCKS.some(r => hypot(r[0] - x, r[1] - z) < r[2] + .8) && !rises.some(r => r !== old && abs(r.a - a) < .17)) return best; } best.x = lerp(s.x, s.tx, .55); best.z = lerp(s.z, s.tz, .55); return best; }

// The pull sets how far the cast could go. How long and how fast you swipe sets how much of that you get.
const reach = (load, swipe) => NEAR + (FAR - NEAR) * load * (LAZY + (1 - LAZY) * swipe);
// The float follows the line your finger draws: carry the swipe on up the screen until it crosses the water at that distance.
function bearing(from, to, d) {
  const at = b => { const a = me.a - b; return pt.set(me.x - sin(a) * d, 0, me.z - cos(a) * d).project(camera); }, w = innerWidth, h = innerHeight, m = (to.x - from.x) / max(1, from.y - to.y); let lo = -.62, hi = .62;
  for (let i = 0; i < 18; i++) { const b = (lo + hi) / 2, p = at(b), px = (p.x + 1) / 2 * w, py = (1 - p.y) / 2 * h; if (px < from.x + m * (from.y - py)) lo = b; else hi = b; } return (lo + hi) / 2;
}
function throwLine(load, len, speed, from, to) {
  const d = reach(load, len * .5 + speed * .5), b = bearing(from, to, d), a = me.a - b; let x = me.x - sin(a) * d, z = me.z - cos(a) * d;
  const nearest = () => rises.reduce((q, r) => { const e = hypot(r.x - x, r.z - z); return e < q[0] ? [e, r] : q; }, [99]);
  let [e, r] = nearest(); if (e < 5) { x = lerp(x, r.x, pace().help); z = lerp(z, r.z, pace().help); [e, r] = nearest(); }
  cast = { x, z, d: hypot(x - me.x, z - me.z), t: 0, time: .75 + d * .032 - speed * .25, off: e, rise: r, from: rodP[21].clone(), high: 2 + d * (.2 - speed * .06) }; mode = 'fly'; buttons(); hint(''); $('swipe').classList.remove('on'); document.body.classList.add('busy'); save.seen.cast = (save.seen.cast | 0) + 1; audio.do('cast', .6 + speed * .6);
}
function splashdown() {
  audio.do('plop'); drops.splash(cast.x, cast.z, .5); const ft = `${round(cast.d * FT)} feet`;
  if (shore(cast.x, cast.z) > -.4) { call('On the bank', 'Reel in and try again', 2); mode = 'reelin'; cast.t = 0; return; }
  const r = cast.rise, off = r ? hypot(r.x - me.x, r.z - me.z) - cast.d : 0, sideways = r ? wrap(atan2(-(cast.x - me.x), -(cast.z - me.z)) - atan2(-(r.x - me.x), -(r.z - me.z))) * cast.d : 0;
  const by = abs(off) >= abs(sideways) ? `${max(5, round(abs(off) * FT / 5) * 5)} feet ${off > 0 ? 'short' : 'long'}` : `${max(5, round(abs(sideways) * FT / 5) * 5)} feet ${sideways > 0 ? 'left' : 'right'}`;
  if (cast.off < 1.9) call('Right on the rise', ft); else call(cast.off < 5 ? 'Good cast' : 'Wide of the rise', `${ft}, about ${by}`);
  const q = cast.off; cast.wait = q < 1.9 ? 1.8 + random() * 2.4 : q < 5 ? 3 + random() * 4 : 6 + random() * 6; cast.none = q > 8 && random() < .5; cast.luck = q < 1.9 ? 1 : q < 5 ? .45 : 0; cast.t = 0; cast.nib = cast.wait * .55; cast.dip = 0; mode = 'wait'; buttons('', 'Reel in');
}
function strike() { mode = 'strike'; cast.t = 0; buttons(); audio.do('strike'); drops.splash(cast.x, cast.z, .7); call('Fish on!', 'Tap to set the hook', 0); }
function hookSet() {
  const f = hatch(draw(site.site), cast.luck); if (!save.log.length) { f.len = min(f.len, FISH[f.kind].len[0] + 4); f.lb = FISH[f.kind].k * f.len ** 3; }                    // a gentle first fish
  bout = { f, ...plan(f, pace()), pos: .5, dir: 1, c: .5, hits: 0, slips: 0, t: 0, last: 0, d0: cast.d, pull: 0, jump: -1, wob: random() * 9 }; mode = 'fight'; quiet(); fish3.set(f);
  $('fName').textContent = `${FISH[f.kind].name} on`; const c = $('rider'), g = c.getContext('2d'); g.clearRect(0, 0, 280, 124); g.drawImage(drawFish(f.kind), 0, 0, 280, 124);
  $('pulls').innerHTML = '<i></i>'.repeat(bout.need); $('line').innerHTML = '<i></i>'.repeat(pace().line); zone(); $('fight').hidden = false; document.body.classList.add('reeling'); audio.do('good'); hint((save.seen.reel | 0) < 3 ? 'Tap when the fish is inside the gold range' : ''); save.seen.reel = (save.seen.reel | 0) + 1;
}
function zone() { const z = bout.zone, c = bout.c; $('zone').style.top = (c - z / 2) * 100 + '%'; $('zone').style.height = z * 100 + '%'; }
function pull() {
  const b = bout; if (b.t - b.last < .2 || b.t < .35) return; b.last = b.t;             // a resting palm or a double tap doesn't count twice
  const ok = abs(b.pos - b.c) <= b.zone / 2 + .02, r = $('rail'); r.className = ''; void r.offsetWidth; r.className = ok ? 'hit' : 'miss'; setTimeout(() => r.className = '', 240);
  if (ok) { b.hits++; $('pulls').children[b.hits - 1].className = 'on'; b.pull = 1; audio.do('good'); if (b.hits >= b.need) return lift(); let c; do c = .16 + random() * .68; while (abs(c - b.c) < .16); b.c = c; zone(); if (random() < FISH[b.f.kind].jump * .55 && b.jump < 0) { b.jump = 0; audio.do('splash'); } if (b.hits === b.need - 1) call('Almost in', '', 1.2); }
  else { b.slips++; $('line').children[pace().line - b.slips].className = 'off'; audio.do('slip'); if (b.slips >= pace().line) return lost(); if (b.slips === pace().line - 1) call('Easy now', 'The line is about to go', 1.6); }
}
function lost() { audio.do('snap'); $('fight').hidden = true; document.body.classList.remove('reeling'); hint(''); call('It broke off', 'There are more where that came from', 2.6); mode = 'reelin'; cast.t = -.9; bout = null; renew(cast.rise); }
function renew(r) { const i = max(0, rises.indexOf(r)); rises[i] = rise(rises[i]); }
function lift() { mode = 'lift'; cast.t = 0; $('fight').hidden = true; document.body.classList.remove('reeling'); hint(''); quiet(); audio.do('splash'); drops.splash(cast.x, cast.z, 1.3); }
function plateOf(kind, el, caught = true) { const f = FISH[kind]; el.className = 'plate' + (caught ? '' : ' none'); el.innerHTML = `<div class="no"><span>Plate ${f.plate}</span><span>Broad River</span></div>`; const c = document.createElement('canvas'), s = drawFish(kind); c.width = s.width; c.height = s.height - 60; c.getContext('2d').drawImage(s, 0, -30); el.append(c); el.insertAdjacentHTML('beforeend', `<strong>${f.name}</strong><em>${f.latin}</em>`); }
function landed() {
  const f = bout.f, b = save.best[f.kind], record = !b || f.lb > b.lb; save.count[f.kind] = (save.count[f.kind] || 0) + 1; const e = { kind: f.kind, len: f.len, lb: f.lb, day: save.day, at: site.site.name, hour: save.hour }; if (record) save.best[f.kind] = e; save.log.unshift(e); save.log.length = min(save.log.length, 40); save.today.push(e); store();
  plateOf(f.kind, $('cPlate')); $('cLb').textContent = lbs(f.lb); $('cLen').textContent = inches(f.len); $('cNote').textContent = !b ? `Your first ${FISH[f.kind].name.toLowerCase()}. It's in the journal.` : record ? `A new personal best. The old one was ${lbs(b.lb)}.` : `Taken at ${e.at}, ${clock(e.hour)}`; mode = 'card'; show('catch'); audio.do('land'); renew(cast.rise);
}

// ---------- sheets ----------
function show(id) { if (sheet) $(sheet).hidden = true; sheet = id; if (id) $(id).hidden = false; if (id === 'map') mapSheet(); if (id === 'book') bookSheet(); if (id === 'opts') optSheet(); }
let charted = false;
function mapSheet() {
  if (!charted) { drawChart($('chart').firstElementChild); charted = true; }
  const pins = $('pins'), list = $('spots'); pins.innerHTML = list.innerHTML = '';
  const b = document.createElement('div'); b.className = 'boat'; const [bx, by] = place(me.x, me.z); b.style.cssText = `left:${bx}%;top:${by}%;transform:rotate(${-me.a}rad)`; pins.append(b);
  if (!spots.length) list.textContent = 'The river has gone quiet for the evening.';
  spots.slice().sort((a, b) => a.site.x - b.site.x).forEach((s, i) => {
    const [x, y] = place(s.site.x, s.site.z), p = document.createElement('button'); p.className = 'pin' + (s === goal ? ' on' : ''); p.style.cssText = `left:${x}%;top:${y}%;--p:${clamp((s.until - save.hour) / s.len, 0, 1) * 100}%`; p.innerHTML = `<b>${i + 1}</b>`; p.setAttribute('aria-label', s.site.name);
    const d = document.createElement('div'); d.className = 'spot' + (s === goal ? ' on' : ''); d.innerHTML = `<b>${i + 1}. ${s.site.name}</b><p>${s.site.note}. Best for ${likely(s.site)}.</p><p class="t">Good until ${clock(s.until)}</p><button class="btn">${s === site ? 'You are here' : 'Paddle there'}</button>`;
    d.lastChild.onclick = () => { audio.do('tap'); s === site ? show(null) : travel(s); };
    p.onclick = () => { audio.do('tap'); goal = s === site ? null : s; mapSheet(); }; pins.append(p); list.append(d);
  });
}
function travel(s) { $('fade').classList.add('on'); audio.do('paddle'); setTimeout(() => { save.hour = min(save.hour + hypot(s.site.x - me.x, s.site.z - me.z) / 2600, s.until - .5 > save.hour ? s.until - .5 : save.hour); if (site) leave(); me.x = s.site.x; me.z = s.site.z; me.a = facing(s.site); me.v = 0; show(null); fishHere(s); snapCam = true; setTimeout(() => $('fade').classList.remove('on'), 250); }, 600); }
function bookSheet() {
  $('plates').innerHTML = ''; for (const k of KINDS) { const d = document.createElement('div'), pl = document.createElement('div'), b = save.best[k], n = save.count[k] || 0; plateOf(k, pl, !!n); d.append(pl); d.insertAdjacentHTML('beforeend', n ? `<p class="best">Best: ${lbs(b.lb)}, ${inches(b.len)}</p><p>Caught ${n}. ${FISH[k].note}</p>` : `<p class="best">Not caught yet</p><p>${FISH[k].note}</p>`); $('plates').append(d); }
  $('logT').hidden = !save.log.length; $('log').innerHTML = save.log.slice(0, 16).map(e => `<li>Day ${e.day}, ${clock(e.hour)}: ${FISH[e.kind].name}, ${lbs(e.lb)}, ${e.at}</li>`).join('');
}
function optSheet() { $('pace').innerHTML = ''; for (const k in PACE) { const b = document.createElement('button'); b.textContent = PACE[k].name; b.className = k === save.pace ? 'on' : ''; b.onclick = () => { save.pace = k; store(); audio.do('tap'); optSheet(); }; $('pace').append(b); } $('paceNote').textContent = pace().note; for (const [id, k, n] of [['tMusic', 'music', 'Music'], ['tSound', 'sound', 'River and reel']]) { $(id).textContent = `${n}: ${save[k] ? 'on' : 'off'}`; $(id).className = save[k] ? 'on' : ''; } }
for (const [id, k] of [['tMusic', 'music'], ['tSound', 'sound']]) $(id).onclick = () => { save[k] = audio.on[k] = !save[k]; audio.apply(); store(); optSheet(); };
for (const b of document.querySelectorAll('.shut')) b.onclick = () => show(null);
$('bMap').onclick = () => show('map'); $('bBook').onclick = () => show('book'); $('bSet').onclick = () => show('opts');
$('bRelease').onclick = () => { show(null); drops.splash(me.x - sin(me.a + .5) * 2, me.z - cos(me.a + .5) * 2, .8); audio.do('plop'); ready(); };
$('bMain').onclick = () => { const s = here(); if (mode === 'paddle' && s) fishHere(s); };
$('bBack').onclick = () => { if (mode === 'ready') leave(); else if (mode === 'wait') { mode = 'reelin'; cast.t = 0; buttons(); quiet(); } };
$('go').onclick = () => { document.body.classList.remove('title'); mode = 'paddle'; if (!save.seen.go) { save.seen.go = 1; hint('Touch and hold the water to paddle that way', 7); setTimeout(() => { if (mode === 'paddle' && !sheet) hint('Tap Chart to see where the fish are, or look for gulls circling', 8); }, 8500); } };
function dusk() { const n = save.today.length, top = save.today.reduce((a, b) => !a || b.lb > a.lb ? b : a, null); $('dT').textContent = `Sundown, day ${save.day}`; $('dP').textContent = n ? `${n} fish today. The best was a ${lbs(top.lb)} ${FISH[top.kind].name.toLowerCase()} from ${top.at}.` : 'No fish today. The river will be there in the morning.'; show('dusk'); }
$('bDawn').onclick = () => { $('fade').classList.add('on'); setTimeout(() => { if (site) leave(); save.day++; save.hour = DAWN; save.today = []; goal = null; freshSpots(); store(); show(null); setTimeout(() => $('fade').classList.remove('on'), 300); }, 600); };

// ---------- touch, mouse and keys ----------
const hold = { id: null, x: 0, y: 0 }, keys = {}; let pullG = null;
const H = () => innerHeight, full = p => clamp((H() - p.y0) * .8, H() * .18, H() * LOAD), rodLoad = () => pullG ? clamp((pullG.low.y - pullG.y0) / full(pullG), 0, 1) : 0;
$('game').addEventListener('pointerdown', e => {
  audio.wake(); if (sheet) return; if (mode === 'fight') return pull(); if (mode === 'strike') return hookSet();
  if (mode === 'paddle' && hold.id === null) { hold.id = e.pointerId; hold.x = e.clientX; hold.y = e.clientY; }
  if (mode === 'ready' && !pullG) { pullG = { id: e.pointerId, y0: e.clientY, low: { x: e.clientX, y: e.clientY }, path: [[e.timeStamp, e.clientX, e.clientY]] }; mode = 'load'; }
  try { $('game').setPointerCapture(e.pointerId); } catch { /* pen lifted already */ }
});
$('game').addEventListener('pointermove', e => {
  if (e.pointerId === hold.id) { hold.x = e.clientX; hold.y = e.clientY; }
  if (pullG?.id === e.pointerId) { const p = pullG; p.path.push([e.timeStamp, e.clientX, e.clientY]); if (e.clientY >= p.low.y) { p.low = { x: e.clientX, y: e.clientY }; p.path = [p.path.at(-1)]; } if (p.low.y - e.clientY > H() * .5) release(e); }
});
function release(e) {
  const p = pullG, load = rodLoad(), up = p.low.y - e.clientY; pullG = null; if (up < H() * .04 || p.low.y - p.y0 < H() * .03) { ready(); hint('Pull down first, then swipe up toward the rings', 5); $('swipe').classList.add('on'); return; }
  p.path.push([e.timeStamp, e.clientX, e.clientY]); let v = 0;                                                    // best speed held for at least a tenth of a second, so a twitch doesn't count
  p.path.forEach((q, i) => { const s = p.path.slice(i + 1).find(r => r[0] - q[0] >= 100); if (s) v = max(v, (q[2] - s[2]) / (s[0] - q[0])); }); if (!v) v = up / 100;
  throwLine(load, clamp(up / (H() * SWEEP), 0, 1), clamp((v * 1000 / H() - .3) / (FAST - .3), 0, 1), p.low, { x: e.clientX, y: e.clientY });
}
const up = e => { if (e.pointerId === hold.id) hold.id = null; if (pullG?.id === e.pointerId) { if (e.type === 'pointercancel') { pullG = null; ready(); } else release(e); } };
for (const t of ['pointerup', 'pointercancel']) $('game').addEventListener(t, up);
addEventListener('pointerup', () => audio.wake()); addEventListener('contextmenu', e => e.preventDefault()); for (const t of ['gesturestart', 'dblclick']) addEventListener(t, e => e.preventDefault());
addEventListener('keydown', e => { keys[e.code] = true; if (e.repeat || e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter') && mode !== 'fight' && mode !== 'strike') return; audio.wake(); if (e.code === 'Escape' && sheet && !['catch', 'dusk'].includes(sheet)) return show(null); if (sheet) return; if (e.code === 'Space') { e.preventDefault(); if (mode === 'fight') pull(); else if (mode === 'strike') hookSet(); else if (mode === 'paddle') $('bMain').click(); } if (e.code === 'KeyM' && ['paddle', 'ready'].includes(mode)) show('map'); });
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; hold.id = null; });
document.addEventListener('visibilitychange', () => { audio.hush(document.hidden); store(); });

// ---------- every frame ----------
const here = () => spots.find(s => hypot(s.site.x - me.x, s.site.z - me.z) < 17);
function paddling(dt) {
  let turn = 0, go = 0; if (hold.id !== null) { turn = clamp((hold.x / innerWidth - .5) * 2.4, -1, 1); go = 1 - abs(turn) * .55; }
  if (keys.ArrowLeft || keys.KeyA) turn = -1; if (keys.ArrowRight || keys.KeyD) turn = 1; if (keys.ArrowUp || keys.KeyW) go = 1; else if ((keys.ArrowDown || keys.KeyS)) go = -.35; else if (turn && hold.id === null) go = max(go, .25);
  if (sheet) turn = go = 0; me.turn = lerp(me.turn, turn, ease(2.6, dt)); me.v = lerp(me.v, go * TOP_SPEED, ease(go ? .75 : .5, dt)); me.a = wrap(me.a - me.turn * dt * .72);
  let x = me.x - sin(me.a) * me.v * dt, z = me.z - cos(me.a) * me.v * dt; const s = shore(x, z);
  if (s > -2.2) { const gx = shore(x + 1, z) - shore(x - 1, z), gz = shore(x, z + 1) - shore(x, z - 1), l = hypot(gx, gz) || 1, k = s + 2.2; x -= gx / l * k; z -= gz / l * k; if (me.v > 2.5) audio.do('bump'); me.v *= 1 - min(1, dt * 4); }
  for (const [rx, rz, rs] of ROCKS) { const dx = x - rx, dz = z - rz, r = rs * 1.15 + .75; if (abs(dx) < r && abs(dz) < r) { const l = hypot(dx, dz) || 1; if (l < r) { x = rx + dx / l * r; z = rz + dz / l * r; if (me.v > 2.5) audio.do('bump'); me.v *= 1 - min(1, dt * 3); } } }
  if (abs(x) > END) { x = sign(x) * END; if (me.v > .5 && now > (paddling.said || 0)) { call('Too shallow past here', 'Turn back toward the landing', 3); paddling.said = now + 6; } }
  me.x = x; me.z = z;
  const working = go !== 0 || abs(turn) > .1; const before = stroke; if (working || stroke % 1 > .02) stroke += dt * .72; if (floor(before) !== floor(stroke)) { side = me.turn < -.25 ? 1 : me.turn > .25 ? -1 : floor(stroke) % 6 < 3 ? 1 : -1; if (!working) stroke = floor(stroke); } if (working && before % 1 < .18 && stroke % 1 >= .18) { audio.do('paddle'); const c = cos(me.a), n = sin(me.a); water.ring(me.x + c * side * .8 - n * .4, me.z - n * side * .8 - c * .4, .9); }
  const h = here(); buttons(h && !sheet ? 'Fish here' : '', '');
}
const poseA = V(), poseB = V(), up3 = V(0, -1, 0), q0 = new THREE.Quaternion();
function movePaddle() { const p = canoe.paddle; p.visible = stand < .4; const t = stroke % 1, rest = 1 - min(1, me.v / 1.2 + (hold.id !== null)), w = t < .16 ? 0 : t < .62 ? sin((t - .16) / .46 * PI) ** .6 : 0, f = t < .16 ? t / .16 * -.1 : t < .62 ? (t - .16) / .46 : 1 - (t - .62) / .38; const z = lerp(-.55, .5, clamp(f, 0, 1)); poseA.set(side * .2, .86 - w * .1, z * .45 + .28); poseB.set(side * (.78 + (1 - w) * .12), .16 - w * .55, z - .35); poseA.lerp(V(-.25, .42, .25), rest); poseB.lerp(V(.72, .36, -.95), rest); p.position.copy(poseA); p.quaternion.setFromUnitVectors(up3, poseB.sub(poseA).normalize()); }

let snapCam = true; const eye = V(), look = V(), R = V(), F = V(), T = V(), tip = V();
function seeing(dt) {
  const s = ['title', 'paddle'].includes(mode) ? 0 : 1; stand = snapCam ? s : lerp(stand, s, ease(2.4, dt)); const b = sin(now * 1.1) * .012 + sin(now * .7) * .01;
  canoe.position.set(me.x, b, me.z); canoe.rotation.set(sin(now * .8) * .006 - me.v * .0015, me.a, sin(now * 1.3) * .012 + me.turn * .035);
  const back = lerp(1.5, .25, stand), hgt = lerp(1.0, 1.72, stand), ti = mode === 'title'; F.set(-sin(me.a), 0, -cos(me.a)); eye.set(me.x, hgt + b * 1.4 + (ti ? .25 : 0), me.z).addScaledVector(F, -back);
  look.copy(eye).addScaledVector(F, 10); look.y = eye.y - lerp(.75, 1.75, stand); if (ti) { look.addScaledVector(R.set(F.z, 0, -F.x), 1.4 * cos(now * .05) + 1.6); look.y += .9; }
  if (mode === 'fight' && cast) look.lerp(T.set(cast.x, .6, cast.z), .22);
  camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld(); snapCam = false;
}
function tackle(dt) {
  const vis = stand > .55; rod.visible = line.visible = reel.visible = vis; if (!vis) { float.visible = false; return; }
  const load = mode === 'load' ? rodLoad() : 0; let a = .82, y = 0; if (mode === 'load') a = lerp(.95, 1.75, load); if (mode === 'fly') a = lerp(.35, .55, cast.t); if (mode === 'wait') a = .62; if (mode === 'strike') a = .5; if (mode === 'fight') a = 1.02 + bout.pull * .16; if (mode === 'lift') a = 1.15; if (mode === 'reelin') a = .75;
  rodA = lerp(rodA, a, ease(mode === 'fly' ? 26 : 9, dt)); bend = lerp(bend, mode === 'fight' ? .62 + bout.pull * .3 + sin(now * 9) * .03 : mode === 'lift' ? .55 : mode === 'load' ? load * .25 : mode === 'strike' ? .3 : 0, ease(10, dt));
  const to = cast && mode !== 'fly' ? T.set(cast.x, cast.y || 0, cast.z) : null;
  for (let i = 0; i < 22; i++) { const t = i / 21, L = t * 2.15; F.set(.36 + t * -.12 + y, -.4 + sin(rodA) * L, -.7 - cos(rodA) * L); rodP[i].copy(F).applyMatrix4(camera.matrixWorld); }
  if (to) { tip.copy(rodP[21]); R.copy(to).sub(tip).normalize().multiplyScalar(bend * 1.25); for (let i = 0; i < 22; i++) rodP[i].addScaledVector(R, (i / 21) ** 2.4); }
  rod.draw(rodP, (t, d) => lerp(.0085, .0018, t ** .7) * (t < .13 ? 1.5 : 1)); reel.position.copy(rodP[3]).addScaledVector(R.set(0, -1, 0).applyQuaternion(camera.quaternion), .05); reel.quaternion.copy(camera.quaternion); if (mode === 'fight' ? bout.pull > .1 : mode === 'reelin') reel.arm.rotation.x -= dt * 16;
  tip.copy(rodP[21]); if (fish3.visible) fish3.localToWorld(T.set(-.45, 0, 0)); else if (cast) T.set(cast.x, (cast.y || 0) + .08, cast.z); else T.copy(tip).add(V(0, -.75 + sin(now * 1.7) * .02, 0)); float.visible = mode !== 'fight' && mode !== 'lift'; float.position.copy(T); float.position.y -= .08; float.scale.setScalar(cast ? 1 + cast.d * .035 : .55);
  const sag = !cast ? 0 : mode === 'fight' || mode === 'lift' ? .02 : mode === 'fly' ? -.6 * (1 - cast.t) : mode === 'reelin' ? .1 : min(1.1, tip.y * .55); for (let i = 0; i < 26; i++) { const t = i / 25; lineP[i].lerpVectors(tip, T, t); lineP[i].y = max(cast ? .02 : -9, lineP[i].y - sin(t * PI) * sag); } line.draw(lineP, (t, d) => max(.0011, d * .00062));
}
function fishing(dt) {
  for (let i = 0; i < rises.length; i++) { const r = rises[i]; if ((r.t -= dt) < 0) { r.t = 1.1 + random() * .7; water.ring(r.x + (random() - .5) * .5, r.z + (random() - .5) * .5, 1.5); } if (mode === 'ready' && (r.life -= dt) < 0) rises[i] = rise(r); }
  if (!cast) return; const c = cast; c.t += dt;
  if (mode === 'fly') { const k = min(1, c.t / c.time); if (!c.a) c.a = [c.x, c.z]; const [x, z] = c.a; c.x = lerp(c.from.x, x, k); c.z = lerp(c.from.z, z, k); c.y = lerp(c.from.y, 0, k) + sin(k * PI) * c.high; if (k >= 1) { c.x = x; c.z = z; c.y = 0; splashdown(); } }
  else if (mode === 'wait') { c.y = sin(now * 2.2) * .02 - (c.dip = max(0, c.dip - dt * .35)); if (c.t > c.nib && !c.none) { c.nib += .5 + random() * .9; c.dip = .07; water.ring(c.x, c.z, .7); audio.do('nibble'); } if (c.t > c.wait) { if (c.none) { call('No takers there', 'Reel in and cast at the rings', 3); mode = 'reelin'; c.t = -.6; buttons(); } else strike(); } }
  else if (mode === 'strike') { c.y = -.3; if (c.t % .4 < dt) water.ring(c.x, c.z, 1.5); if (c.t > pace().hook) { call('It got away', 'Tap as soon as the float goes under', 2.6); mode = 'reelin'; c.t = -.4; } }
  else if (mode === 'reelin') { c.y = 0; const k = max(0, c.t); const dx = me.x - c.x, dz = me.z - c.z, l = hypot(dx, dz); if (c.t > 0) { const s = min(l, dt * 17); c.x += dx / l * s; c.z += dz / l * s; } if (l < 2.5 && c.t > 0) ready(); }
  else if (mode === 'fight') { const b = bout; b.t += dt; b.pull = max(0, b.pull - dt * 1.6); const v = (1 + b.burst * (sin(b.t * 2.1 + b.wob) + sin(b.t * 3.7) * .7)) / b.sweep; b.pos += b.dir * max(.25 / b.sweep, v) * dt; if (b.pos > 1) { b.pos = 2 - b.pos; b.dir = -1; } if (b.pos < 0) { b.pos = -b.pos; b.dir = 1; }
    $('rider').style.transform = `translateY(${b.pos * $('rail').clientHeight}px) rotate(${b.dir * 9}deg)`;
    const d = lerp(b.d0, 4.2, b.hits / b.need); b.d = lerp(b.d ?? b.d0, d, ease(1.6, dt)); const a = me.a + sin(b.t * .9 + b.wob) * .22 + sin(b.t * 2.3) * .05, ox = c.x, oz = c.z; c.x = me.x - sin(a) * b.d; c.z = me.z - cos(a) * b.d; let y = -.14 + sin(b.t * 3) * .05, tilt = 0;
    if (b.jump >= 0) { b.jump += dt / 1.05; y = sin(min(1, b.jump) * PI) * 1.35 - .1; tilt = cos(min(1, b.jump) * PI) * 1; if (b.jump >= 1) { b.jump = -1; audio.do('splash'); drops.splash(c.x, c.z, 1.2); } } else if ((b.ring = (b.ring || 0) - dt) < 0) { b.ring = .4; water.ring(c.x, c.z, 1.2); if (random() < .3) drops.splash(c.x, c.z, .35); }
    c.y = y; fish3.visible = true; fish3.position.set(c.x, y, c.z); fish3.rotation.set(sin(b.t * 13) * .18, me.a + (c.x * cos(me.a) - ox * cos(me.a) - (c.z - oz) * sin(me.a) > 0 ? PI : 0) + sin(b.t * 9) * .3, -tilt, 'YXZ'); fish3.updateMatrixWorld(); }
  else if (mode === 'lift') { const k = min(1, c.t / 1.25), e = k * k * (3 - 2 * k), a = me.a + .12 * (1 - e), d = lerp(3.8, 1.75, e); c.x = me.x - sin(a) * d; c.z = me.z - cos(a) * d; c.y = lerp(-.2, 1.32, e); fish3.visible = true; fish3.position.set(c.x, c.y - .3 * bout.f.len * .0254, c.z); fish3.rotation.set(0, me.a + sin(c.t * 7) * .25 * (1 - e), -1.1 * e, 'YXZ'); fish3.updateMatrixWorld(); if (random() < .3) drops.splash(c.x, c.z, .1); if (k >= 1 && c.t > 1.75) landed(); }
}
const pt = V(); const tags = [0, 1].map(() => { const s = document.createElement('span'); $('marks').append(s); return s; });
function labels() { tags.forEach((s, i) => { const r = rises[i], on = r && (mode === 'ready' || mode === 'load') && !sheet && stand > .8; if (on) { pt.set(r.x, .1, r.z).project(camera); const ft = `${round(hypot(r.x - me.x, r.z - me.z) * FT / 5) * 5} ft`; if (s.textContent !== ft) s.textContent = ft; s.style.transform = `translate(${(pt.x + 1) / 2 * innerWidth}px,${(1 - pt.y) / 2 * innerHeight}px)`; } s.style.opacity = on && pt.z < 1 ? 1 : 0; }); }
function tagReach() { const s = $('reach'), on = mode === 'load' && rodLoad() > .02; s.classList.toggle('on', on); if (on) { const t = `Up to ${round(reach(rodLoad(), 1) * FT / 5) * 5} ft`; if (s.textContent !== t) s.textContent = t; s.style.transform = `translate(${clamp(pullG.low.x, 130, innerWidth - 130)}px,${pullG.y0}px)`; } }
let hudT = 0;
function hud(dt) { if ((hudT -= dt) > 0) return; hudT = .12; $('time').textContent = clock(save.hour); $('day').textContent = `Day ${save.day}`; const s = mode === 'paddle' && goal; $('guide').hidden = !s; if (s) { $('gName').textContent = s.site.name; $('gInfo').textContent = `${round(hypot(s.site.x - me.x, s.site.z - me.z) * 1.0936 / 5) * 5} yards, until ${clock(s.until)}`; $('needle').style.transform = `rotate(${-wrap(aim(s.site.x, s.site.z) - me.a)}rad)`; } }
let slow = 0, frames = 0;
function tick(dt) {
  now += dt; U.uTime.value += dt; const live = !sheet && mode !== 'title' && !document.body.classList.contains('loading');
  if (live) { save.hour = min(20, save.hour + dt * HOURS_PER_SEC); checkSpots(); if (save.hour >= DUSK && ['paddle', 'ready'].includes(mode)) dusk(); }
  setHour(save.hour); scene.fog.color.copy(U.uLow.value).lerp(U.uMid.value, .3); scene.fog.density = U.uFog.value * .9; hemi.color.copy(U.uAmb.value).lerp(U.uTop.value, .22); sun.color.copy(U.uSunCol.value); sun.position.copy(U.uSunDir.value).multiplyScalar(50); sun.position.y += 12;
  if (canoeTo && live) { const k = ease(1.7, dt); me.x = lerp(me.x, canoeTo.x, k); me.z = lerp(me.z, canoeTo.z, k); me.a += wrap(canoeTo.a - me.a) * k; me.turn *= 1 - k; }
  if (mode === 'title') me.a = aim(me.x - 60, mid(me.x - 60)); if (mode === 'paddle') paddling(dt); fish3.visible = false; seeing(dt); if (!sheet) fishing(dt); tackle(dt); movePaddle(); drops.step(dt); labels(); hud(dt);
  tagReach(); water.u.uCanoe.value.set(me.x, me.z, -sin(me.a), cos(me.a)); audio.tick(dt, shoalAt(me.x), me.v);
}
function render() { water.mirror(renderer, scene, camera, [rod, line, reel, canoe.paddle, drops.m]); line.visible = false; renderer.setRenderTarget(paint.target); renderer.render(scene, camera); paint.show(renderer); if (rod.visible) { line.visible = true; renderer.autoClear = false; renderer.render(line, camera); renderer.autoClear = true; } }      // the line goes on last, with the finest brush
let last = 0;
function loop(t) { requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (raw > .25) return; tick(min(.05, raw)); render(); if (++frames > 90) { slow = raw > .024 ? slow + 1 : max(0, slow - .5); if (slow > 45 && ratio > .9) { ratio *= .85; slow = 0; resize(); } } }   // trade a little sharpness for smoothness if the frame rate drops

// ---------- begin ----------
const steps = [() => scene.add(buildSky()), () => buildLand(scene), () => buildPlants(scene), () => { buildRocks(scene); buildLandmarks(scene); }, () => { water = buildWater(); paint = buildPaint(); scene.add(water.mesh); gulls = buildGulls(scene); canoe = buildCanoe(); scene.add(canoe); }, () => { fish3 = buildFish(); scene.add(fish3); }, () => { resize(); freshSpots(); checkSpots(); tick(.016); render(); }];
(async () => {
  save.hour = clamp(save.hour, DAWN, DUSK); try { await Promise.race([Promise.all(['500 20px "Libre Franklin"', '700 20px "Libre Franklin"', '30px "IM Fell Double Pica"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch { /* fallbacks will do */ }
  for (let i = 0; i < steps.length; i++) { steps[i](); $('load').querySelector('i').style.width = (i + 1) / steps.length * 100 + '%'; await new Promise(r => setTimeout(r, 16)); }
  document.body.classList.remove('loading'); document.body.classList.add('title'); requestAnimationFrame(t => { last = t; loop(t); });
  if (DEBUG) window.G = { me, save, get mode() { return mode; }, get spots() { return spots; }, get rises() { return rises; }, get bout() { return bout; }, get cast() { return cast; }, travel, fishHere, show, SITES, ratio: () => ratio, step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt); render(); }, spotAt(id) { const s = { site: SITES.find(q => q.id === id), from: save.hour, until: 19, len: 4 }; spots[0] = s; return s; }, camera, renderer };
})();
