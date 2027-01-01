import { IDENT, mul, apply, invert, homography, robustHomography, area, bounds, inside, iou, contour, simplify, tidy, hug, settle } from './geom.js?v=6';
import { sheet, dark, locate, toPlain, carry, expect, bridge, ghost } from './tags.js?v=6';
import { Light, LOOKS, MEDIA } from './render.js?v=6';
import { sample } from './sample.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const MOODS = [
  { name: 'Ember', colors: ['#ff2a00', '#ff8a1f', '#ffe3a8'], looks: [0, 5, 1, 2, 9], wall: 7 },
  { name: 'Tidal', colors: ['#0a36ff', '#00c2d6', '#d9fff4'], looks: [6, 2, 0, 5, 1], wall: 2 },
  { name: 'Neon', colors: ['#ff0f7b', '#6a2bff', '#19f0ff'], looks: [1, 8, 3, 2, 5], wall: 1 },
  { name: 'Grove', colors: ['#0a7a3b', '#b6e31c', '#fff4b0'], looks: [3, 0, 7, 5, 2], wall: 0 },
  { name: 'Ghost', colors: ['#33457d', '#b9c6ff', '#ffffff'], looks: [4, 1, 7, 4, 5], wall: 7 },
  { name: 'Parade', colors: ['#ffb000', '#ff2f5e', '#2de0a5'], looks: [5, 3, 8, 1, 6], wall: 2 }
];
const S = { photo: null, aspect: 16 / 9, objects: [], maybe: [], mood: 2, wall: false, H: null, dots: [], upright: false, picked: null, isSample: false };
const past = [];
let mode = 'home', drawing = null, lining = false, drag = null, hold = 0, drawMode = false, serial = 1;

/* ---------- light ---------- */
const canvas = $('light');
let light, thumbs;
try { light = new Light(canvas); } catch (e) { $('home').querySelector('p').textContent = 'Onto needs WebGL 2, which this browser does not have.'; throw e; }
let wallShape = null;
light.onrestore = () => { light.setPhoto(S.photo); S.objects.forEach(o => { o.shape = null; if (o.media) { o.media.tex = null; } }); wallShape = null; };

const outline = o => o.poly;
// On the projector, an object sits where the scan saw it, plus any nudge by hand.
const shift = o => { const n = o.nudge && [1, 0, o.nudge[0], 0, 1, o.nudge[1], 0, 0, 1]; return n && o.fit ? mul(n, o.fit) : n || o.fit || null; };
const refit = o => { o.fit = S.H && S.dots.length ? settle(o.poly, S.dots, S.H) : null; };
function prepare(o) {
  o.shape ||= light.shape([o.poly], { kind: o.kind });
  if (o.media && !o.media.tex) { o.media.tex = light.texture(); o.media.fresh = true; }
  if (o.media && (o.media.fresh || (o.media.el.tagName === 'VIDEO' && o.media.el.readyState > 1))) { light.upload(o.media.tex, o.media.el); o.media.fresh = false; }
}
const reshape = o => { light.drop(o.shape); o.shape = null; };
const touched = () => { light.drop(wallShape); wallShape = null; };
const lookOf = (o, i) => (o.media && o.look === MEDIA ? MEDIA : o.look ?? MOODS[S.mood].looks[i % 5]);
const colorsOf = o => MOODS[o.pal ?? S.mood].colors;

function items() {
  const list = S.objects.map((o, i) => {
    prepare(o);
    return { shape: o.shape, look: lookOf(o, i), colors: colorsOf(o), grow: o.grow, seed: o.id, media: o.media, size: Math.abs(area(o.poly)), warp: mode === 'project' ? shift(o) : null };
  }).sort((a, b) => b.size - a.size);
  if (S.wall) {
    wallShape ||= light.shape(S.objects.map(outline), { wall: [0, 0, S.aspect, 1] });
    list.unshift({ shape: wallShape, look: MOODS[S.mood].wall, colors: MOODS[S.mood].colors, wall: true, seed: 3 });
  }
  return list;
}
// Scene units -> stage units while arranging: the photo, fitted to the space there is.
function fitView() {
  const r = canvas.clientWidth / canvas.clientHeight, cover = mode === 'home';
  const k = (r > S.aspect) !== cover ? 1 : r / S.aspect; // share of the height the photo takes
  const h = k, w = k * S.aspect / r;
  return [w / S.aspect, 0, (1 - w) / 2, 0, h, (1 - h) / 2, 0, 0, 1];
}
const view = () => (mode === 'project' ? S.H || fitView() : fitView());

const clock = { last: 0, t: 0 };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function tick(now) {
  requestAnimationFrame(tick);
  if (!S.photo || $('scan').classList.contains('running')) return;
  const dt = Math.min(.1, (now - clock.last) / 1000); clock.last = now;
  const a = hear(now);
  clock.t += dt * (still && mode !== 'project' ? .15 : 1) * (1 + a.level * .8);
  const q = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * q), h = Math.round(canvas.clientHeight * q);
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; lines(); }
  light.frame({ items: items(), view: view(), sim: mode === 'project' ? 0 : mode === 'home' ? .2 : .42, time: clock.t, beat: a.beat, level: a.level });
  if (mode === 'project' && !lining && hold && now > hold) { hold = 0; $('bar').classList.add('away'); }
}

/* ---------- sound ---------- */
let ear = null;
function hear(now) {
  if (!ear) return { beat: .25 + .25 * Math.sin(now / 900), level: .25 };
  ear.an.getByteFrequencyData(ear.bins);
  const avg = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += ear.bins[i]; return s / (b - a) / 255; };
  const bass = avg(1, 8), all = avg(1, 180);
  ear.top = Math.max(ear.top * .998, bass, .15); ear.mean += (bass - ear.mean) * .04;
  ear.beat = Math.max(ear.beat * .9, Math.min(1, Math.max(0, bass - ear.mean * 1.1) / ear.top * 3));
  ear.level += (Math.min(1, all * 2.2) - ear.level) * .15;
  return ear;
}
async function sound() {
  if (ear) { ear.stream.getTracks().forEach(t => t.stop()); ear.ctx.close(); ear = null; }
  else try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    await ctx.resume();
    const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .5;
    ctx.createMediaStreamSource(stream).connect(an);
    ear = { ctx, stream, an, bins: new Uint8Array(512), top: .2, mean: 0, beat: 0, level: 0 };
  } catch { say('Onto needs the microphone to follow music. Allow it in your browser settings.'); }
  for (const b of ['sound', 'sound2']) $(b).setAttribute('aria-pressed', !!ear);
}

/* ---------- finding objects ---------- */
let reader = null, tracer = null, finder = 'off', run = 0, later = null;
function hire() {
  const w = new Worker('segment.js?v=6', { type: 'module' }), calls = new Map(); let n = 0;
  const fail = t => { calls.forEach(c => c.no(Error(t))); calls.clear(); };
  w.onmessage = ({ data: m }) => {
    if (m.type === 'progress') { if (finder === 'busy') say(`Getting the object finder, ${Math.round(m.part * 100)}%. This happens once.`); }
    else if (m.type === 'looking') { if (finder === 'busy') say('Looking for objects'); }
    else { const c = calls.get(m.id); calls.delete(m.id); m.error ? c?.no(Error(m.error)) : c?.ok(m.result); }
  };
  w.onerror = e => fail(e.message || 'worker');
  return {
    ask: (type, data = {}, move = []) => new Promise((ok, no) => { calls.set(++n, { ok, no }); w.postMessage({ id: n, type, ...data }, move); }),
    quit() { w.terminate(); fail('stopped'); }
  };
}
// If the phone closes the page while a photo is being read, the note is still there next time, and that visit goes without.
const NOTE = 'onto-reading', note = v => { try { v ? localStorage.setItem(NOTE, v) : localStorage.removeItem(NOTE); } catch { /* private mode */ } };
let crashed = false; try { crashed = !!localStorage.getItem(NOTE); } catch { /* private mode */ }
note('');
addEventListener('pagehide', () => note('')); // leaving on purpose is not a crash, nor is being closed in the background
document.addEventListener('visibilitychange', () => note(!document.hidden && reader ? '1' : ''));

// Reads the photo, then closes the worker that did it before opening the one that traces.
async function study(me) {
  if (crashed) throw Error('closed the page last time');
  reader?.quit(); tracer?.quit(); tracer = null;
  const k = Math.min(1, 1024 / Math.max(S.photo.width, S.photo.height)), c = document.createElement('canvas'), w = c.width = Math.round(S.photo.width * k), h = c.height = Math.round(S.photo.height * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(S.photo, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data.buffer; c.width = c.height = 0;
  const mine = reader = hire(); let seen;
  note('1');
  try { seen = await mine.ask('read', { pixels: px, w, h }, [px]); } finally { mine.quit(); if (reader === mine) { reader = null; note(''); } }
  if (me !== run) return false;
  const t = tracer = hire(); await t.ask('hold', { seen, w, h }, [seen.buffer]);
  return me === run;
}
const toScene = p => p.map(([x, y]) => [x * S.aspect, y]);
let grey = null; // the photo in grey, for pulling outlines onto its edges
const clean = raw => {
  const t = tidy(toScene(raw)), { width: w, height: h } = S.photo;
  if (grey?.of !== S.photo) { const d = S.photo.getContext('2d').getImageData(0, 0, w, h).data; grey = Object.assign(new Float32Array(w * h), { of: S.photo }); for (let i = 0; i < grey.length; i++) grey[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; }
  return { ...t, poly: hug(t.poly, t.kind, grey, w, h) };
};

// Floors, walls and whatever lies outside the projector's reach are not objects.
function backdrop(p) {
  const b = bounds(p), e = .012, edges = (b[0] < e) + (b[1] < e) + (b[2] > S.aspect - e) + (b[3] > 1 - e);
  if (edges > 2 || (edges === 2 && Math.abs(area(p)) > S.aspect * .12)) return true;
  if (!S.H) return false;
  const back = invert(S.H), lit = [[0, 0], [1, 0], [1, 1], [0, 1]].map(q => apply(back, q));
  const out = p.filter(q => !inside(lit, ...q)).length / p.length;
  return out > .5 || iou(p, lit) > .6;
}
async function findAll() {
  const me = ++run; S.maybe = []; finder = 'busy'; later = null; say('Getting the object finder'); ready(); lines();
  try {
    if (!await study(me)) return;
    finder = 'on';
    if (later) { const p = later; later = null; await askAt(p); }
    const nx = S.aspect > 1 ? 9 : 5, ny = S.aspect > 1 ? 5 : 9, grid = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) grid.push([(i + .5) / nx, (j + .5) / ny]);
    for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) grid.push([i / nx, j / ny]); // and between those, so nothing small hides between rows
    let spread = grid.map((_, i) => grid[i * 30 % grid.length]); // jump around, so the first results cover the whole photo
    let kept = [];
    while (spread.length) {
      const got = await tracer.ask('trace', { points: spread.splice(0, 3) });
      if (me !== run) return;
      kept = kept.concat(got.filter(f => f.score > .84 && f.steady > (f.size < .02 ? .62 : .8) && f.size > .0015 && f.size < .45 && f.solid > .75).map(f => ({ ...f, rough: simplify(f.poly, .004) })));
      kept.sort((a, b) => b.score * b.steady - a.score * a.steady);
      const pick = [];
      for (const f of kept) if (pick.length < 32 && !pick.some(p => iou(p.rough, f.rough, 24) > .6)) pick.push(f);
      kept = pick;
      spread = spread.filter(p => !kept.some(f => f.size < .06 && inside(f.rough, ...p))); // already have what is there
      S.maybe = kept.map(f => f.neat ??= clean(f.poly)).filter(m => !backdrop(m.poly) && !S.objects.some(o => iou(o.poly, m.poly, 32) > .7));
      say(`Found ${S.maybe.length} so far`); ready(); lines();
    }
    hint();
  } catch (e) {
    console.warn('object finder', e);
    if (me !== run) return;
    finder = 'failed';
    say(crashed ? 'Onto closed while finding objects last time, so that is off for now. Tap something to trace it by color, or use Draw.' : 'The object finder could not load. Tap something to trace it by color, or use Draw.');
  }
}
// No model: grow outwards from the tap through similar color.
function byColor([x, y]) {
  const w = 240, h = Math.round(w / S.aspect), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(S.photo, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, f = new Float32Array(w * h).fill(-1), sx = Math.min(w - 1, x * w | 0), sy = Math.min(h - 1, y * h | 0);
  const ref = [0, 1, 2].map(i => d[(sy * w + sx) * 4 + i]), todo = [[sy * w + sx, sy * w + sx]], seen = new Uint8Array(w * h);
  while (todo.length) {
    const [k, from] = todo.pop(); if (seen[k]) continue;
    const far = i => Math.hypot(...[0, 1, 2].map(j => d[k * 4 + j] - i[j]));
    if (far(ref) > 62 || far([0, 1, 2].map(j => d[from * 4 + j])) > 16) continue;
    seen[k] = 1; f[k] = 1;
    const kx = k % w; if (kx) todo.push([k - 1, k]); if (kx < w - 1) todo.push([k + 1, k]); if (k >= w) todo.push([k - w, k]); if (k < w * h - w) todo.push([k + w, k]);
  }
  const line = contour(f, w, h), s = Math.abs(area(line));
  return s > 60 && s < w * h * .6 ? line.map(([u, v]) => [(u + .5) / w, (v + .5) / h]) : null;
}
async function askAt(p) {
  const uv = [p[0] / S.aspect, p[1]]; let raw = null;
  if (finder === 'busy' || finder === 'warming') { later = p; return say('Almost ready. That one is next.'); }
  if (finder === 'on') try {
    const got = (await tracer.ask('trace', { points: [uv] })).filter(f => f.size < .7 && f.size > .0008);
    got.sort((a, b) => b.score + b.steady - a.score - a.steady); raw = got[0]?.poly;
  } catch { /* fall through to color */ }
  raw ||= byColor(uv);
  if (!raw) return say('Nothing clear there. Use Draw to circle it.');
  add([clean(raw)]);
}

/* ---------- scene ---------- */
const snap = () => { past.push(S.objects.map(o => ({ ...o, shape: null }))); if (past.length > 40) past.shift(); $('undo').disabled = false; };
function add(list) {
  snap();
  for (const m of list) { const o = { id: serial++, poly: m.poly, kind: m.kind, look: null, pal: null, grow: 0, nudge: null, media: null }; refit(o); S.objects.push(o); }
  S.maybe = S.maybe.filter(m => !list.includes(m)); touched(); hint(); lines(); save();
}
const ready = () => { $('all').disabled = !S.maybe.length; $('project').disabled = !S.objects.length && !S.wall; };
function hint() {
  ready();
  if (S.picked || finder === 'busy') return S.picked && say('');
  const n = S.maybe.length;
  say(n ? `Tap an outline to light it` : S.objects.length ? 'Tap anything else to add it' : 'Tap an object to light it');
}
const say = t => { $('say').textContent = t; };
function setMode(m) {
  mode = m; document.body.dataset.mode = m; lining = false; drawMode = false; drag = drawing = null; S.picked = null;
  $('draw').setAttribute('aria-pressed', false); $('lineup').setAttribute('aria-pressed', false); tray(); lines();
}
function open(photo, { found = [], objects = [], H = null, dots = [], upright = false, isSample = false } = {}) {
  run++; later = null; reader?.quit(); S.objects.forEach(reshape); past.length = 0; $('undo').disabled = true;
  Object.assign(S, { photo, aspect: photo.width / photo.height, objects, maybe: found, H, dots, upright, picked: null, isSample });
  light.setPhoto(photo); touched(); thumbsSoon();
}
async function start(photo, opts) { open(photo, opts); setMode('scene'); hint(); save(); if (!opts?.found) await findAll(); }
async function readPhoto(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try { img.src = url; await img.decode(); return shrink(img, img.naturalWidth, img.naturalHeight); } finally { URL.revokeObjectURL(url); }
}
function shrink(src, w, h) {
  const k = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
}

/* ---------- outlines and touch ---------- */
const px = ([x, y]) => [x * canvas.clientWidth, y * canvas.clientHeight];
const path = (poly, m) => 'M' + poly.map(p => px(apply(m, p)).map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
const grips = () => { const o = S.picked; return mode === 'scene' && o && o.poly.length <= 10 ? o.poly : []; };
const withNudge = o => { const s = shift(o); return s ? mul(s, view()) : view(); };
function lineupGrips() {
  const pts = S.objects.flatMap(o => o.poly.map(p => apply(view(), p)));
  const b = pts.length ? bounds(pts) : [.2, .2, .8, .8], c = (v, top) => Math.min(top, Math.max(.06, v));
  const x0 = c(b[0], .7), x1 = Math.max(x0 + .2, c(b[2], .94)), y0 = c(b[1], .5), y1 = Math.max(y0 + .2, c(b[3], .74)); // clear of the bar
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}
function lines() {
  let s = '';
  if (mode === 'scene') {
    const m = view();
    if (!S.picked) for (const q of S.maybe) s += `<path class="maybe" d="${path(q.poly, m)}"/>`;
    if (S.picked) s += `<path class="chosen" d="${path(S.picked.poly, m)}"/>`;
    for (const p of grips()) { const [x, y] = px(apply(m, p)); s += `<circle class="grip" cx="${x}" cy="${y}" r="8"/>`; }
    if (drawing) s += `<path class="hand" d="M${drawing.map(p => px(apply(m, p)).join(' ')).join('L')}"/>`;
  } else if (mode === 'project' && lining) {
    for (const o of S.objects) s += `<path class="${o === S.picked ? 'chosen' : 'faint'}" d="${path(o.poly, withNudge(o))}"/>`;
    const g = lining.map(px); s += `<path class="faint" d="M${g.map(p => p.join(' ')).join('L')}Z"/>`;
    for (const [x, y] of g) s += `<circle class="grip" cx="${x}" cy="${y}" r="13"/>`;
  }
  $('lines').innerHTML = s;
}
const spot = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
const near = (pts, at, d) => { let b = -1, bd = d; pts.forEach((p, i) => { const [x, y] = px(p), [u, v] = px(at), e = Math.hypot(x - u, y - v); if (e < bd) { bd = e; b = i; } }); return b; };
const under = (list, at, m) => list.filter(o => { const p = apply(invert(m(o)), at); return inside(o.poly, ...p); }).sort((a, b) => Math.abs(area(a.poly)) - Math.abs(area(b.poly)))[0];

$('stage').addEventListener('pointerdown', e => {
  if (mode === 'home' || drag) return;
  $('stage').setPointerCapture(e.pointerId);
  const at = spot(e); drag = { id: e.pointerId, from: at, at, moved: false };
  if (mode === 'scene') {
    const p = apply(invert(view()), at);
    if (drawMode) { drawing = [p]; return; }
    const g = near(grips().map(q => apply(view(), q)), at, 26);
    if (g >= 0) { snap(); drag.grip = g; }
  } else if (lining) {
    const g = near(lining, at, 34);
    if (g >= 0) { drag.corner = g; drag.H = view(); drag.base = lining.map(p => [...p]); drag.fits = S.objects.map(o => o.fit); }
    else if ((S.picked = under(S.objects, at, withNudge) || null)) { drag.obj = S.picked; drag.was = S.picked.nudge || [0, 0]; }
    lines();
  }
});
$('stage').addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const at = spot(e), [a, b] = px(at), [c, d] = px(drag.from);
  if (Math.hypot(a - c, b - d) > 8) drag.moved = true;
  drag.at = at;
  if (drawing) { drawing.push(apply(invert(view()), at)); lines(); }
  else if (drag.grip >= 0) {
    const o = S.picked; o.poly = o.poly.map((p, i) => (i === drag.grip ? apply(invert(view()), at) : p)); reshape(o); touched(); lines();
  } else if (drag.corner >= 0) {
    const to = drag.base.map((p, i) => (i === drag.corner ? at : p)), g = homography(drag.base, to);
    const turns = to.map((p, i) => { const q = to[(i + 1) % 4], r = to[(i + 2) % 4]; return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]); });
    if (g && turns.every(v => v > .002)) {
      const back = invert(g); S.H = mul(g, drag.H); S.dots = []; lining = to; // the scan's dots no longer apply, but what they taught us does
      S.objects.forEach((o, i) => { o.fit = drag.fits[i] && mul(mul(g, drag.fits[i]), back); }); lines();
    } // never let the corners cross
  } else if (drag.obj && drag.moved) { drag.obj.nudge = [drag.was[0] + at[0] - drag.from[0], drag.was[1] + at[1] - drag.from[1]]; lines(); }
});
const lift = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (mode === 'scene') {
    if (drawing) {
      const p = drawing; drawing = null;
      if (p.length > 6 && Math.abs(area(p)) > .0008) { toggleDraw(false); add([tidy(simplify(p, .002))]); } else { say('Draw all the way around the object.'); lines(); }
      return;
    }
    if (d.grip >= 0) { if (S.dots.length) refit(S.picked); return save(); }
    if (e.type === 'pointercancel' || d.moved) return;
    const hit = under([...S.objects, ...S.maybe], d.at, view), p = apply(invert(view()), d.at);
    if (!hit) { if (S.picked) return pick(null); if (p[0] > 0 && p[0] < S.aspect && p[1] > 0 && p[1] < 1) { say('Tracing it'); askAt(p); } return; }
    if (S.objects.includes(hit)) pick(hit === S.picked ? null : hit); else { pick(null); add([hit]); }
  } else if (mode === 'project') {
    if (lining) { S.upright = upright(); return save(); }
    const dx = d.at[0] - d.from[0];
    if (Math.abs(dx) > .15) return mood(S.mood + (dx < 0 ? 1 : -1));
    if (!d.moved) showBar($('bar').classList.contains('away'));
  }
};
$('stage').addEventListener('pointerup', lift); $('stage').addEventListener('pointercancel', lift);

/* ---------- tray ---------- */
const pressed = (box, i) => [...$(box).children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
function pick(o) { S.picked = o; tray(); hint(); lines(); }
function tray() {
  const o = S.picked; $('tray-scene').hidden = !!o; $('tray-object').hidden = !o;
  pressed('moods', S.mood); $('mood-name').textContent = MOODS[S.mood].name; $('wall').setAttribute('aria-pressed', S.wall);
  if (!o) return;
  const look = lookOf(o, S.objects.indexOf(o)); pressed('looks', look); pressed('pals', o.pal ?? S.mood);
  $('media').setAttribute('aria-pressed', look === MEDIA); $('grow').value = o.grow * 1000;
}
function mood(i) { S.mood = (i + MOODS.length) % MOODS.length; tray(); thumbsSoon(); save(); }
function toggleDraw(on = !drawMode) { drawMode = on; $('draw').setAttribute('aria-pressed', on); if (on) say('Draw around an object'); else hint(); }

const strip = c => `linear-gradient(90deg, ${c.join(', ')})`;
MOODS.forEach((m, i) => {
  const b = document.createElement('button'); b.innerHTML = `<i style="background:${strip(m.colors)}"></i>${m.name}`; b.onclick = () => mood(i); $('moods').append(b);
  const p = document.createElement('button'); p.ariaLabel = `${m.name} colors`; p.innerHTML = `<i style="background:${strip(m.colors)}"></i>`;
  p.onclick = () => { snap(); S.picked.pal = i; tray(); thumbsSoon(); save(); }; $('pals').append(p);
});
LOOKS.forEach((n, i) => {
  const b = document.createElement('button'); b.innerHTML = `<img alt="">${n}`; b.onclick = () => { snap(); S.picked.look = i; tray(); save(); }; $('looks').append(b);
});
// Each look's button is a small picture of it, in the current colors.
let thumbTimer;
function thumbsSoon() { clearTimeout(thumbTimer); thumbTimer = setTimeout(drawThumbs, 60); }
function drawThumbs() {
  if (!S.photo) return;
  if (!thumbs) { const c = document.createElement('canvas'); c.width = c.height = 120; thumbs = new Light(c); }
  thumbs.setPhoto(S.photo);
  const disc = Array.from({ length: 48 }, (_, i) => [.5 + .5 * Math.cos(i / 24 * Math.PI), .5 + .5 * Math.sin(i / 24 * Math.PI)]), shape = thumbs.shape([disc], {});
  const colors = S.picked ? colorsOf(S.picked) : MOODS[S.mood].colors;
  [...$('looks').children].forEach((b, i) => { thumbs.frame({ items: [{ shape, look: i, colors, seed: 2 }], view: IDENT, sim: 0, time: 6, beat: .4, level: .4 }); b.firstChild.src = thumbs.canvas.toDataURL('image/webp', .8); });
  thumbs.drop(shape);
}

/* ---------- projecting ---------- */
let awake = null;
const upright = () => innerHeight > innerWidth;
async function keepAwake() { try { awake = await navigator.wakeLock?.request('screen'); } catch { /* not available */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && mode === 'project') keepAwake(); });
function showBar(on, ms = 4000) { $('bar').classList.toggle('away', !on); hold = on ? performance.now() + ms : 0; }
function project(byEye = false) {
  setMode('project'); if (!S.H) S.H = fitView(); keepAwake(); S.upright = upright();
  document.documentElement.requestFullscreen?.().catch(() => {});
  if (byEye) lineup(true); else showBar(true, 2500);
}
function lineup(on = !lining) {
  lining = on && lineupGrips(); S.picked = null; $('lineup').setAttribute('aria-pressed', !!lining); $('lineup').textContent = lining ? 'Done' : 'Line up'; showBar(true); lines();
}
function leave() { awake?.release(); awake = null; if (document.fullscreenElement) document.exitFullscreen(); lining = false; $('lineup').textContent = 'Line up'; setMode('scene'); hint(); save(); }

/* ---------- scanning: a sheet of markers, one camera ---------- */
let stream = null;
async function openScan() {
  $('how').close(); setNote();
  if (!navigator.mediaDevices?.getUserMedia) return alertBox('The camera needs a secure (https) page. You can still use a photo and line up by eye.');
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
  catch { return alertBox('Onto could not open the camera. Allow it in your browser settings, or use a photo.'); }
  $('cam').srcObject = stream; $('cam').play().catch(() => {}); $('scan').hidden = false;
}
function closeScan() { stream?.getTracks().forEach(t => t.stop()); stream = null; $('cam').srcObject = null; $('scan').hidden = true; $('scan').classList.remove('running'); $('dots').hidden = true; $('scan-help').hidden = false; }
const setNote = t => { $('scan-help').firstElementChild.textContent = t || 'Turn the phone sideways and get the whole lit area in view. Hold the phone close to the projector lens, without blocking the light. Your hand is fine, and the lights can stay on. Hold still for a few seconds while the pattern shows.'; };
const alertBox = t => { if (mode === 'home') $('home').querySelector('p').textContent = t; else say(t); };
const eye = document.createElement('canvas'); // one canvas for every frame: phones are slow to give canvas memory back
const camera = (wide = Math.min(1600, $('cam').videoWidth)) => {
  const v = $('cam'), h = Math.round(wide * v.videoHeight / v.videoWidth); if (eye.width !== wide || eye.height !== h) { eye.width = wide; eye.height = h; }
  eye.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0, wide, h); return eye;
};

// A photo of the room only counts once the camera has delivered a frame newer than the change on the wall.
const fresh = () => new Promise((ok, no) => {
  const v = $('cam'); if (!v.requestVideoFrameCallback) return ok();
  const t = setTimeout(() => no(Error('stalled')), 2500); v.requestVideoFrameCallback(() => { clearTimeout(t); ok(); });
});

// Shows the sheet, plain light, then the sheet's opposite, and repeats until one round is good. Then it shows a finer
// sheet and its opposite, for the smaller things. The phone may drift: every photo is matched to the plain one.
// show('sheet' | 'plain' | 'opposite' | 'fine' | 'fine opposite' | 'done') changes the projector; grab() photographs the
// room. Both are swapped out in tests.
export async function measure(show, grab, aspect, hold = 480, newest = fresh) {
  const marks = sheet(aspect), fine = sheet(aspect, true), keep = document.createElement('canvas'), began = performance.now(), log = measure.log = []; // log: for ?debug
  let best = null, seen = 0, w, h, frame;
  const gray = async what => {
    show(what); await wait(hold); await newest();
    const c = frame = grab(), d = c.getContext('2d').getImageData(0, 0, w = c.width, h = c.height).data, o = new Float32Array(w * h);
    for (let i = 0; i < o.length; i++) o[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    return o;
  };
  let one = await gray('sheet'), turn = 'opposite';
  for (let round = 0; round < 7 && performance.now() - began < 20000; round++) {
    const plain = await gray('plain'), spare = document.createElement('canvas'); spare.width = w; spare.height = h; spare.getContext('2d').drawImage(frame, 0, 0); // the very photo we measure
    const two = await gray(turn), got = locate(one, two, w, h, marks), stain = got.tags.size > 11 ? ghost(plain, w, h, marks) : 0;
    seen = Math.max(seen, got.tags.size); log.push([got.tags.size, +got.moved.toFixed(3), +stain.toFixed(2), Math.round(performance.now() - began)]);
    if (got.tags.size > 11 && stain < .05) {
      const score = got.tags.size / marks.length - got.moved * 6;
      if (!best || score > best.score) { best = { ...got, score, one, two, plain }; keep.width = w; keep.height = h; keep.getContext('2d').drawImage(spare, 0, 0); }
    } else hold = Math.min(1100, hold + 200); // the wall may be showing things later than we think
    spare.width = spare.height = 0;
    if (best && best.score > (round < 2 ? .4 : .2)) break;
    one = two; turn = turn === 'sheet' ? 'opposite' : 'sheet';
  }
  if (!best) return { seen, of: marks.length };
  const c = await gray('fine'), d = await gray('fine opposite'); show('done'); await wait(60);
  const { plain } = best, tags = carry(best.tags, toPlain(best.one, best.two, best.M, plain, w, h).m);
  const list = (t, m) => [...t].map(([id, q]) => ({ at: q.map(([x, y]) => [x / h, y / h]), to: m[id].corners })), dots = list(tags, marks), guess = expect(fine, tags, marks);
  if (guess) {
    const got = locate(c, d, w, h, fine, guess), about = got.M && bridge(got.tags, fine, tags, marks);
    if (about) { const more = carry(got.tags, toPlain(c, d, got.M, plain, w, h, about).m); dots.push(...list(more, fine)); log.push([more.size, +got.moved.toFixed(3), 'fine', Math.round(performance.now() - began)]); }
  }
  return { photo: keep, dots, seen, of: marks.length, fit: robustHomography(dots.flatMap(d => d.at), dots.flatMap(d => d.to), .012) };
}
function paintSheet(what, aspect) {
  const c = $('dots'), g = c.getContext('2d'), q = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * q), h = Math.round(innerHeight * q);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const flip = what.includes('opposite'), done = what === 'done';
  g.fillStyle = flip || done ? '#000' : '#fff'; g.fillRect(0, 0, w, h);
  if (done) { g.fillStyle = '#fff'; g.font = `500 ${18 * q}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText('Got it. Working out the shape of the room.', w / 2, h / 2); }
  if (done || what === 'plain') return;
  g.fillStyle = flip ? '#fff' : '#000';
  for (const m of sheet(aspect, what.includes('fine'))) for (let r = 0; r < 6; r++) for (let k = 0; k < 6; k++) if (dark(m.code, k, r)) {
    const x = Math.round((m.x + k * m.cell) * h), y = Math.round((m.y + r * m.cell) * h); g.fillRect(x, y, Math.round((m.x + (k + 1) * m.cell) * h) - x, Math.round((m.y + (r + 1) * m.cell) * h) - y);
  }
}
async function runScan() {
  const size = [innerWidth, innerHeight].join();
  $('scan').classList.add('running'); $('scan-help').hidden = true; $('dots').hidden = false;
  const aspect = innerWidth / innerHeight; let got; try { got = await measure(what => paintSheet(what, aspect), camera, aspect); } catch (e) { console.warn('scan', e); got = { stalled: true }; }
  const again = t => { $('scan').classList.remove('running'); $('scan-help').hidden = false; $('dots').hidden = true; setNote(t); };
  if (size !== [innerWidth, innerHeight].join()) return again('The phone turned during the scan. Keep it on its side and try again.');
  if (got.stalled) return again('The camera stopped sending pictures. Tap Cancel, then start the scan again.');
  if (!got.fit && got.seen < 3) return again('The camera could not see the pattern. Check that the wall shows the same picture as your phone, and that the camera is pointed at it.');
  if (!got.fit || got.fit.inliers < 24) return again(`Only ${got.seen} of ${got.of} markers were readable. Move closer, so the lit area nearly fills the picture, and face it more directly.`);
  closeScan();
  await start(got.photo, { H: got.fit.m, dots: got.dots, upright: upright() });
}

/* ---------- saving, on this device only ---------- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('onto', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (how, fn) => { const d = await db(); return new Promise((ok, no) => { const q = fn(d.transaction('kv', how).objectStore('kv')); q.onsuccess = () => { ok(q.result); d.close(); }; q.onerror = () => { no(q.error); d.close(); }; }); };
let saveTimer;
function save() {
  if (S.isSample) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      const photo = await new Promise(r => S.photo.toBlob(r, 'image/jpeg', .88));
      await store('readwrite', s => s.put({ photo, mood: S.mood, wall: S.wall, H: S.H, dots: S.dots, upright: S.upright, maybe: S.maybe, objects: S.objects.map(({ shape, media, ...o }) => ({ ...o, blob: media?.blob })) }, 'last'));
    } catch (e) { console.warn('save', e); }
  }, 500);
}
async function loadLast() {
  const d = await store('readonly', s => s.get('last')); if (!d) return;
  const photo = await readPhoto(d.photo), objects = [];
  for (const { blob, ...o } of d.objects) objects.push({ ...o, media: blob ? await loadMedia(blob).catch(() => null) : null });
  serial = Math.max(0, ...objects.map(o => o.id)) + 1; S.mood = d.mood; S.wall = d.wall;
  start(photo, { found: d.maybe, objects, H: d.H, dots: (d.dots || []).filter(m => m.at.length === 4), upright: d.upright });
  finder = 'warming'; const me = run; // get the finder ready again so taps work
  study(me).then(ok => { if (ok) { finder = 'on'; hint(); if (later) askAt(later); later = null; } }, () => { if (me === run) { finder = 'failed'; hint(); } });
}
async function loadMedia(blob) {
  const url = URL.createObjectURL(blob);
  if (blob.type.startsWith('video')) {
    const el = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src: url });
    await new Promise((ok, no) => { el.onloadeddata = ok; el.onerror = no; el.load(); }); el.play().catch(() => {});
    return { blob, el, aspect: el.videoWidth / el.videoHeight, fresh: true };
  }
  const el = await readPhoto(blob); return { blob, el, aspect: el.width / el.height, fresh: true };
}

/* ---------- buttons ---------- */
const on = (id, fn) => { $(id).onclick = fn; };
on('go-scan', openScan); on('how-scan', openScan); on('scan-cancel', closeScan); on('scan-start', runScan);
on('go-photo', () => $('photo-file').click()); on('go-sample', () => showSample(true)); on('go-last', loadLast);
on('back', async () => { setMode('home'); await wait(0); showSample(false); $('go-last').hidden = !(await store('readonly', s => s.get('last')).catch(() => null)); });
on('undo', () => { const was = past.pop(); if (!was) return; S.objects.forEach(reshape); S.objects = was; $('undo').disabled = !past.length; touched(); pick(null); save(); });
on('all', () => add([...S.maybe])); on('draw', () => toggleDraw()); on('sound', sound); on('sound2', sound);
on('wall', () => { S.wall = !S.wall; tray(); ready(); save(); });
on('done', () => pick(null)); on('media', () => $('media-file').click());
on('remove', () => { snap(); const o = S.picked; S.objects = S.objects.filter(x => x !== o); S.maybe.push({ poly: o.poly, kind: o.kind }); reshape(o); touched(); pick(null); save(); });
on('project', () => (S.H && S.upright === upright() ? project() : $('how').showModal()));
on('how-eye', () => { $('how').close(); S.H = null; project(true); }); on('how-close', () => $('how').close());
on('exit', leave); on('prev', () => { mood(S.mood - 1); showBar(true); }); on('next', () => { mood(S.mood + 1); showBar(true); }); on('lineup', () => lineup());
$('grow').oninput = e => { S.picked.grow = e.target.value / 1000; }; $('grow').onchange = save;
$('photo-file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const p = await readPhoto(f); await start(p, {}); } catch (err) { console.warn(err); alertBox('That photo would not open. Try a JPEG or PNG.'); } };
$('media-file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; const o = S.picked; if (!f || !o) return;
  try { const m = await loadMedia(f); snap(); o.media = m; o.look = MEDIA; tray(); save(); } catch { say('That file would not open.'); }
};
addEventListener('resize', () => { if (lining) lining = lineupGrips(); requestAnimationFrame(lines); });
addEventListener('keydown', e => { if (e.key === 'Escape' && mode === 'project') leave(); });

function showSample(enter) {
  const s = sample(); S.wall = false;
  open(s.canvas, { found: enter ? s.found.slice(1) : [], objects: s.found.slice(0, enter ? 1 : 99).map(m => ({ id: serial++, poly: m.poly, kind: m.kind, look: null, pal: null, grow: 0, nudge: null, media: null })), isSample: true });
  finder = 'failed'; // the demo's outlines are known, so taps elsewhere just trace by color
  if (enter) { setMode('scene'); hint(); } else { tray(); lines(); }
}
showSample(false);
store('readonly', s => s.get('last')).then(d => { $('go-last').hidden = !d; }, () => {});
if (crashed) $('home').querySelector('p').textContent = 'Onto closed while reading your photo last time. Your scene is saved, and finding objects is off for this visit.';
requestAnimationFrame(tick);
if (new URLSearchParams(location.search).has('debug')) window.onto = { S, shift, light, measure, findAll, start, project, view, readPhoto };
