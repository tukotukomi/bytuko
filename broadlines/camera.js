// The camera: what the lens does to light and focus, the viewfinder, and how a picture is judged.
import * as THREE from 'three';
import { BIRDS, DOING } from './birds.js';
const { abs, min, max, hypot, log2, round, sqrt, tan, PI } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const STOPS = [2.8, 4, 5.6, 8, 11, 16], SHUTS = [30, 60, 125, 250, 500, 1000, 2000, 4000], FILMS = ['Color', 'Warm', 'Mono'], WIDE = 28, LONG = 600, ISO = 125;
export const fovOf = mm => 2 * Math.atan(12 / mm) * 180 / PI;                 // a 35 mm frame is 24 mm tall
// the lens as it stands. mm: focal length. stop, shut: places in the lists above. focus: metres
export const lens = { mm: 70, stop: 2, shut: 4, film: 0, focus: 30, lock: null };
const light = h => 10.2 + 4.4 * smooth(6, 9.5, h) * smooth(20, 16.8, h);        // brightness of the day, in stops
// how many stops too bright (+) or too dark (-) the picture comes out: aperture and shutter speed together, against the light of the day
export const meter = h => over(lens.shut, h);
// the shutter speed that suits this aperture and this light
export const balance = h => { let k = 0; for (let i = 1; i < SHUTS.length; i++) if (abs(over(i, h)) < abs(over(k, h))) k = i; return k; };
const over = (i, h) => light(h) + log2(ISO / 100) - log2(SHUTS[i] * STOPS[lens.stop] ** 2);
// how wide a point at d metres smears, as a share of the frame's height. Real optics.
export const smear = d => lens.mm ** 2 / STOPS[lens.stop] * abs(1 / (d * 1000) - 1 / (lens.focus * 1000)) / 24;

// the picture area: always 3:2 across, however the screen is held
export function frame() {
  const W = innerWidth, H = innerHeight, tall = W < H, small = min(W, H) < 560, w = tall ? W - 24 : min(W - (small ? 230 : 300), (H - (small ? 84 : 210)) * 1.5), h = w / 1.5;
  return { x: (W - w) / 2, y: (H - h) / 2 - (tall ? H * .035 : small ? 26 : 22), w, h };
}

// ---------- judging ----------
// Each picture is measured, not guessed: the bird is drawn by itself, then again with everything in front of it, and the two are compared.
const mark = new THREE.MeshBasicMaterial({ color: 0xff00ff, fog: false, side: THREE.DoubleSide }), RW = 240;
let rt = null, buf = null;
function count(renderer, what, camera, rect, w, h) {
  const W = innerWidth, H = innerHeight; if (!rt || rt.width !== w || rt.height !== h) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h); buf = new Uint8Array(w * h * 4); }
  camera.setViewOffset(W, H, rect.x, rect.y, rect.w, rect.h); const c = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(); renderer.setClearColor(0, 1); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(what, camera); renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf); renderer.setRenderTarget(null); renderer.setClearColor(c, a); camera.clearViewOffset();
  let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (buf[i] > 215 && buf[i + 1] < 40 && buf[i + 2] > 215) { n++; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
  return { n, x0: x0 / w, x1: (x1 + 1) / w, y0: 1 - (y1 + 1) / h, y1: 1 - y0 / h };
}
function marked(b, f) { const was = b.parts.map(p => p.material), inks = []; b.parts.forEach(p => p.material = mark); b.root.traverse(o => { if (o.isInk && o.visible) { o.visible = false; inks.push(o); } }); try { return f(); } finally { b.parts.forEach((p, i) => p.material = was[i]); inks.forEach(o => o.visible = true); } }
export function measure(renderer, scene, camera, birds, flock) {
  const f = frame(), v = new THREE.Vector3(), W = innerWidth, H = innerHeight, list = [];
  for (const b of birds) { flock.centre(b, v); const d = v.distanceTo(camera.position); v.project(camera); if (v.z > 1) continue; const x = ((v.x + 1) / 2 * W - f.x) / f.w, y = ((1 - v.y) / 2 * H - f.y) / f.h, big = BIRDS[b.kind].size / d / (2 * tan(camera.fov * PI / 360)); if (x < -.15 || x > 1.15 || y < -.15 || y > 1.15 || big < .012) continue; list.push({ b, d, big, s: min(big, .7) * (1.3 - hypot(x - .5, y - .5)) }); }
  list.sort((a, b) => b.s - a.s); const h = round(RW * f.h / f.w);
  for (const { b, d } of list.slice(0, 3)) {
    const r = marked(b, () => { const whole = count(renderer, b.root, camera, { x: f.x - f.w * .5, y: f.y - f.h * .5, w: f.w * 2, h: f.h * 2 }, RW, h), alone = count(renderer, b.root, camera, f, RW, h), seen = count(renderer, scene, camera, f, RW, h); return { whole, alone, seen, map: buf.slice() }; });
    if (r.alone.n < 5 || r.seen.n / r.alone.n < .06) continue; return { b, d, ...r, w: RW, h, inside: min(1, r.alone.n / max(1, r.whole.n * 4)), view: min(1, r.seen.n / r.alone.n), others: list.length - 1 };
  }
  return null;
}
// m: from measure. px: the finished picture at the same size as the measurement. blur: smear from movement, as a share of the frame
// shook: true when the camera moved more than the bird did
export function judge(m, px, blur, camera, shook) {
  const o = BIRDS[m.b.kind], A = m.alone, fill = max(A.x1 - A.x0, A.y1 - A.y0), cx = (A.x0 + A.x1) / 2 - .5, cy = (A.y0 + A.y1) / 2 - .5;
  let sum = 0, hot = 0, n = 0; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const i = (y * m.w + x) * 4, j = ((m.h - 1 - y) * m.w + x) * 4; if (m.map[j] < 216 || m.map[j + 1] > 39 || m.map[j + 2] < 216) continue; const L = (px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255; sum += L; n++; if (L > .965) hot++; } const lum = n ? sum / n : .4; hot /= max(1, n);
  const soft = smear(m.d), sharp = 1 - smooth(.0025, .016, soft), still = 1 - smooth(.004, .035, blur), view = m.view ** .85 * (.25 + .75 * sharp) * (.25 + .75 * still);
  const near = min(hypot(cx, cy), ...[-1 / 6, 1 / 6].flatMap(a => [hypot(cx - a, cy), hypot(cx - a, cy - 1 / 6), hypot(cx - a, cy + 1 / 6)])), size = smooth(.05, .34, fill) * (1 - .5 * smooth(.86, 1.05, fill)), place = 1 - smooth(.07, .3, near);
  const f = new THREE.Vector3(Math.cos(m.b.yaw + m.b.look), 0, -Math.sin(m.b.yaw + m.b.look)), r = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), to = new THREE.Vector3(camera.position.x - m.b.x, 0, camera.position.z - m.b.z).normalize(), side = f.dot(r), front = f.dot(to), room = abs(cx) < .06 || abs(side) < .35 ? 1 : cx * side < 0 ? 1 : .35;
  const framing = (.58 * size + .28 * place + .14 * room) * m.inside ** 1.5, off = log2(max(.02, lum) / o.lum), exposure = (1 - smooth(.35, 1.35, abs(off))) * (1 - .6 * smooth(.12, .5, hot));
  const doing = m.b.doing && (DOING[m.b.doing] || null), moment = doing ? (['dive', 'strike', 'flap', 'stretch'].includes(m.b.doing) ? 1 : .88) : .35 + .3 * smooth(-.35, .5, front) + (m.others ? .05 : 0);
  const score = round(100 * (.36 * view + .32 * framing + .15 * exposure + .17 * moment) * (.45 + .55 * smooth(.08, .45, min(view, framing, .25 + exposure)))), stars = score >= 86 ? 5 : score >= 71 ? 4 : score >= 54 ? 3 : score >= 36 ? 2 : 1;
  const parts = { view, framing, exposure, moment }, weak = ['view', 'framing', 'exposure'].reduce((a, b) => parts[b] < parts[a] ? b : a), worst = parts[weak] < .74 ? weak : 'moment'; let tip;
  if (stars === 5) tip = doing ? `Caught it ${doing}. That one belongs on the wall.` : 'Sharp, clear and well framed.';
  else if (worst === 'view') tip = m.view < .75 ? 'Something is in the way. Wait for it to move, or try from another spot.' : sharp < still ? 'A little out of focus. Hold the brackets on the bird until they turn gold.' : shook ? 'The camera shook. Zoomed in this far, it needs a faster shutter speed.' : 'The bird moved during the shot. Use a faster shutter speed to freeze it.';
  else if (worst === 'framing') tip = m.inside < .92 ? 'Part of the bird is outside the frame.' : size < .6 ? 'Zoom in, or paddle closer.' : fill > .9 ? 'A touch too close. Give it some room.' : place < room ? 'Put it in the middle, or on one of the thin lines.' : 'Leave space on the side the bird is looking toward.';
  else if (worst === 'exposure') tip = off > 0 || hot > .15 ? 'The bird is too bright. Use a faster shutter speed or a higher f-number.' : 'The bird is too dark. Use a slower shutter speed or a lower f-number.';
  else tip = doing ? 'So close to perfect. Fill a little more of the frame.' : 'Lovely and clear. Wait for it to sing, stretch or fly for a better score.';
  return { kind: m.b.kind, score, stars, tip, doing, parts, debug: { fill, lum, off, hot, soft, blur, seen: m.view, inside: m.inside, near } };
}
