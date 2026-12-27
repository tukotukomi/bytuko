// The Broad River as plain maths: where the water is, how deep it runs, and where the fish hold.
// Everything else (3D banks, the chart, collisions) asks this file, so they always agree.
// x runs downstream, z runs across. v is the distance across from the middle of the river. Metres.
const { sin, cos, abs, min, max, hypot, floor, exp, PI } = Math;
export const END = 760, MAPX = 940, MAPZ = 300, FT = 3.281;
const clamp = (x, a, b) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y) { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w; }
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 3) * .15;

const bell = (x, w) => exp(-(x / w) * (x / w));
// ---------- the three stretches ----------
// One is loaded at a time. Picking another saves the choice and starts the page again on it.
// bends: how the middle of the river wanders. cliffs: [x, bank (-1 or 1), half length, height, distance back from the water].
export const PLACES = {
  shoals: { name: 'Carolina Shoals', state: 'South Carolina', note: 'Broad, warm water, islands and an old railroad trestle.', bends: [58, .0058, 22, .0131, 1.9], swing: 9, landing: { x: 4, v: 2 }, look: [-56, 0], cliffs: [], peak: 0,
    half: x => 40 + 8 * sin(x * .011 + 1) + 27 * bell(x + 330, 115) + 23 * bell(x - 300, 100),
    islands: [{ name: 'Heron Island', x: -330, v: 5, rx: 88, rz: 17 }, { name: 'Cane Island', x: 292, v: -4, rx: 62, rz: 13 }, { name: '', x: 372, v: 10, rx: 20, rz: 6 }], around: [[-330, 88, -1], [320, 86, 1]],
    shoals: [{ x: -520, w: 40 }, { x: -92, w: 26 }, { x: 512, w: 40 }], creek: [[62, -20, 13], [70, -75, 11], [92, -118, 10], [140, -146, 13], [186, -150, 27], [222, -146, 22]] },
  gorge: { name: 'Hickory Nut Gorge', state: 'North Carolina', note: 'Cold, quick trout water under granite cliffs and a tall waterfall.', bends: [40, .0072, 14, .017, 1.1], swing: 6, landing: { x: 4, v: 0 }, look: [-120, -34], peak: 118, clear: true,
    half: x => 27 + 4 * sin(x * .013 + 1) + 13 * bell(x + 300, 85) + 17 * bell(x - 264, 80) + 9 * bell(x - 610, 70),
    cliffs: [[-215, -1, 120, 66, 62], [120, -1, 150, 58, 74], [-520, 1, 130, 52, 66], [330, 1, 140, 60, 76], [560, -1, 120, 62, 70]],
    islands: [{ name: 'Laurel Island', x: 264, v: -2, rx: 52, rz: 10 }], around: [[264, 54, 1]], shoals: [{ x: -590, w: 34 }, { x: -430, w: 26 }, { x: -120, w: 30 }, { x: 118, w: 26 }, { x: 440, w: 36 }], creek: [] },
  lure: { name: 'Lake Lure', state: 'North Carolina', note: 'Wide, deep water in fall color, with Rumbling Bald standing over it.', bends: [24, .0045, 8, .011, .4], swing: 20, landing: { x: 4, v: 74 }, look: [-150, -190], peak: 104, fall: true, lake: true,
    half: x => (112 + 20 * sin(x * .0085 + .6) + 12 * sin(x * .021 + 2)) * (1 - .42 * smooth(430, 760, abs(x))),
    cliffs: [[-150, -1, 230, 92, 84], [440, 1, 140, 66, 96], [360, -1, 110, 44, 120]],
    islands: [{ name: 'Pine Island', x: 330, v: 18, rx: 34, rz: 16 }], around: [[330, 60, -1]], shoals: [], creek: [[-250, 84, 26], [-292, 128, 22], [-330, 158, 24]] },
};
const asked = () => { try { const q = new URLSearchParams(location.search).get('place'); if (PLACES[q]) return q; } catch { /* no page, as in tests */ } try { const q = localStorage.getItem('tl-place'); if (PLACES[q]) return q; } catch { /* first visit */ } return 'shoals'; };
export const PLACE = asked(), HERE = PLACES[PLACE];
const [B1, F1, B2, F2, P2] = HERE.bends;
export const mid = x => B1 * sin(x * F1) + B2 * sin(x * F2 + P2);
export const MID_GLSL = `${B1.toFixed(1)}*sin(p.x*${F1})-${B2.toFixed(1)}*sin(p.x*${F2}+${P2})`;       // the same line, taken off z in the water's shader
const slope = x => B1 * F1 * cos(x * F1) + B2 * F2 * cos(x * F2 + P2);
export const half = HERE.half, ISLANDS = HERE.islands, SHOALS = HERE.shoals, LANDING = HERE.landing;
export const TRESTLE = PLACE === 'shoals' ? -222 : -1e6;
// the backwater: [x, distance across, half width]
const CREEK = HERE.creek.map(([x, v, w]) => [x, mid(x) + v, w]);

export const shoalAt = x => { let s = 0; for (const o of SHOALS) s = max(s, bell(x - o.x, o.w)); return s; };
export const channel = x => HERE.swing * sin(x * .017 + .6);                                // the deep line, kept clear of rocks
// the whole way down: the deep line, swinging wide of the islands. The chart draws this.
export const route = x => { let v = channel(x); for (const [at, reach, side] of HERE.around) { const k = 1 - smooth(reach, reach + 48, abs(x - at)); v += (side * half(x) * .66 - v) * k; } return v; };
// signed distance to the waterline: negative on the water, positive on land
export function shore(x, z) {
  const v = z - mid(x);
  let d = (abs(v) - half(x)) / hypot(1, slope(x));
  for (let i = 1; i < CREEK.length; i++) {
    const [ax, az, aw] = CREEK[i - 1], [bx, bz, bw] = CREEK[i], ex = bx - ax, ez = bz - az, k = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
    d = min(d, hypot(x - ax - ex * k, z - az - ez * k) - (aw + (bw - aw) * k));
  }
  for (const o of ISLANDS) d = max(d, (1 - hypot((x - o.x) / o.rx, (v - o.v) / o.rz)) * o.rz);
  return d + (fbm(x * .05, z * .05) - .5) * 9;
}
// How far the mountains lift the land here. Slopes climb steadily; cliffs stand straight up out of them.
export function mountain(x, z, s) {
  if (!HERE.peak || s < 8) return 0; const side = z < mid(x) ? -1 : 1; let y = HERE.peak * (.62 + .85 * fbm(x * .0055 + side * 7.3, 3.1)) * smooth(6, 265, s) ** 1.1 + (fbm(x * .022, z * .022) - .5) * 34 * smooth(30, 110, s);
  for (const [cx, cs, w, h, back] of HERE.cliffs) if (cs === side) { const k = min(1, 1.7 * bell(x - cx, w)); if (k < .04) continue; const e = back + (fbm(x * .03 + cx, side) - .5) * 34 + (1 - k) * 30; y += h * k * (.72 * smooth(e, e + 8, s) + .28 * smooth(e + 16, e + 23, s)) * (.86 + .28 * fbm(x * .05, 9)); }
  return y;
}
export function height(x, z, s = shore(x, z)) {
  if (s > 0) return mountain(x, z, s) + 1.25 * smooth(0, 5, s) + smooth(12, 110, s) * 15 * fbm(x * .012 + 9, z * .012) + (fbm(x * .2, z * .2) - .5) * .5 * smooth(1, 6, s);
  const deep = HERE.lake ? 8.4 + 2.6 * sin(x * .012 + 1) : PLACE === 'gorge' ? 2.7 + 1.1 * sin(x * .024 + 2) + bell(x + 300, 60) * 2.6 + bell(x - 610, 50) * 2.2 : 3.6 + 1.7 * sin(x * .021 + 2) + bell(x - 650, 55) * 2.4 + bell(x + 650, 60) * 2 + bell(x - TRESTLE, 34) * 2.2, sh = shoalAt(x) * (abs(z - mid(x)) < half(x) + 6 ? 1 : 0);
  return -(deep + (.75 - deep) * sh) * smooth(0, HERE.lake ? 27 : PLACE === 'gorge' ? 11 : 15, -s) - .02;
}

// Fishing water. at: where the canoe holds. to: the cover you cast toward. like: odds for each fish.
const S = (id, name, note, x, v, tx, tv, like) => ({ id, name, note, x, z: mid(x) + v, tx, tz: mid(tx) + tv, like });
// The same, measured from a bank: side -1 or 1, metres out from it, then how far along and how far out the cover is.
const N = (id, name, note, x, side, out, along, cover, like) => S(id, name, note, x, side * (half(x) - out), x + along, side * (half(x + along) - cover), like);
export const SITES = PLACE === 'gorge' ? [
  N('laurel', 'Laurel Run', 'Shade under the rhododendron', -665, 1, 15, 16, 7, { brook: 7, rainbow: 3 }),
  N('garden', 'Boulder Garden', 'Pockets of slack water between rocks', -540, -1, 14, -18, 12, { rainbow: 6, brook: 3, smallmouth: 1 }),
  N('undercut', 'Undercut Bank', 'Old brown trout lie back in the dark', -372, 1, 16, 16, 5, { brown: 8, rainbow: 1 }),
  N('falls', 'Falls Pool', 'Deep, cold water below the big waterfall', -282, 1, 26, -18, 26, { brown: 5, rainbow: 5 }),
  N('riffle', 'Rainbow Riffle', 'Quick water over clean gravel', -76, -1, 15, -17, 14, { rainbow: 8, brown: 1 }),
  N('gorgelanding', 'The Landing', 'Easy water by the dock', -26, 1, 17, 18, 8, { rainbow: 5, smallmouth: 3 }),
  N('chimney', 'Chimney Pool', 'Slow water under the stone chimney', 172, -1, 17, 17, 9, { smallmouth: 5, brown: 4 }),
  N('island', 'Laurel Island', 'The seam where two currents meet', 336, 1, 17, -16, 14, { rainbow: 5, brook: 4 }),
  N('steps', 'Stair Steps', 'One little drop after another', 480, 1, 14, -17, 12, { brook: 6, rainbow: 4 }),
  N('narrows', 'The Narrows', 'Where the walls come close', 560, -1, 16, 16, 8, { smallmouth: 6, brown: 3 }),
  N('deephole', 'Hickory Hole', 'The deepest water in the gorge', 640, 1, 18, -16, 16, { brown: 7, smallmouth: 3 }),
] : PLACE === 'lure' ? [
  N('river', 'River Mouth', 'Where the Rocky Broad comes in, cool and quick', -690, -1, 24, -18, 16, { whitebass: 6, rainbow: 5, smallmouth: 2 }),
  N('bald', 'Rumbling Bald Bank', 'Broken granite dropping into deep water', -150, -1, 19, 16, 7, { smallmouth: 8, whitebass: 2 }),
  N('slab', 'The Slabs', 'Smooth rock running down under the lake', -330, -1, 20, -16, 8, { smallmouth: 6, rainbow: 3 }),
  S('cove', 'Hidden Cove', 'Still, shallow and full of brush', -296, 124, -318, 146, { largemouth: 5, bluegill: 5, crappie: 3 }),
  N('boathouse', 'Boathouse Row', 'Shade under the boathouses', 66, 1, 20, 16, 7, { crappie: 7, bluegill: 4, largemouth: 3 }),
  N('lurelanding', 'The Landing', 'Bream around the dock posts', -22, 1, 20, 18, 9, { bluegill: 8, crappie: 2, largemouth: 1 }),
  S('open', 'Open Water', 'White bass chasing bait in the middle of the lake', 150, -30, 134, -42, { whitebass: 9 }),
  N('timber', 'Sunken Timber', 'Old trees standing on the bottom', 232, -1, 22, 16, 9, { crappie: 7, largemouth: 4 }),
  S('pine', 'Pine Island', 'A rocky shelf around the island', 264, 20, 284, 20, { smallmouth: 5, bluegill: 3, whitebass: 2 }),
  N('leaf', 'Red Leaf Bank', 'Fallen maples along the shore', 452, 1, 19, -16, 6, { largemouth: 8, bluegill: 3 }),
  N('dam', 'Dam Deeps', 'The deepest, coldest water in the lake', 650, 1, 30, 17, 32, { rainbow: 6, whitebass: 4, smallmouth: 2 }),
] : [
  S('bluff', 'Bluff Pool', 'Deep, cool water under the bluff', -664, 8, -634, -8, { striper: 6, smallmouth: 2, largemouth: 1 }),
  S('lily', 'Lily Shoals', 'Rocks and quick water', -470, 12, -500, 2, { smallmouth: 8, striper: 1 }),
  S('heron', 'Heron Island', 'Eddy below the island', -212 - 8, 30, -246, 14, { smallmouth: 4, largemouth: 3, striper: 1 }),
  S('trestle', 'Trestle Pool', 'Deep around the old pilings', -186, -12, -218, -6, { striper: 7, largemouth: 2 }),
  S('mid', 'Middle Shoals', 'Pocket water behind the rocks', -46, -14, -76, -6, { smallmouth: 7, striper: 2 }),
  S('landing', 'The Landing', 'Shade under the dock', -22, 16, 2, 28, { largemouth: 7, smallmouth: 1 }),
  S('mouth', 'Creek Mouth', 'Bait washing out of the creek', 52, -8, 66, -38, { largemouth: 4, striper: 4 }),
  S('slough', 'The Slough', 'Still, weedy backwater', 162, -146, 190, -158, { largemouth: 9 }),
  S('bend', 'Sycamore Bend', 'A big tree down in the water', 152, 8, 176, 28, { largemouth: 7, smallmouth: 2 }),
  S('cane', 'Cane Island', 'Current seam off the point', 402, -14, 374, -4, { smallmouth: 5, striper: 3, largemouth: 1 }),
  S('ledge', 'Long Ledge', 'A rock shelf across the river', 556, 6, 528, -2, { smallmouth: 7, striper: 2 }),
  S('hole', 'The Blue Hole', 'The deepest water on this stretch', 640, -10, 668, 4, { striper: 8, smallmouth: 1 }),
];

// Rocks: [x, z, size]. Thick on the shoals, a few along the banks, never in the channel.
export const ROCKS = [];
{ const r = rng(41);
  for (const o of SHOALS) for (let i = 0; i < 150; i++) { const x = o.x + (r() + r() - 1) * o.w * 1.25, v = (r() * 2 - 1) * half(x), z = mid(x) + v, s = .35 + r() ** 2.6 * (PLACE === 'gorge' ? 2.5 : 1.9); if (abs(v - channel(x)) > 5 + s && shore(x, z) < -1 && !SITES.some(q => hypot(q.x - x, q.z - z) < 6)) ROCKS.push([x, z, s]); }
  for (let i = 0; i < 700 && ROCKS.length < 620; i++) { const x = (r() * 2 - 1) * (END + 60), z = mid(x) + (r() < .5 ? -1 : 1) * (half(x) + r() * 12 - 7), d = shore(x, z); if (abs(d) < 2.2) ROCKS.push([x, z, .3 + r() ** 2 * (HERE.peak ? 1.9 : 1.1)]); } }

if (PLACE === 'gorge') for (const s of [-1, 1]) for (const [dx, k] of [[-2.8, 1.7], [0, 1.9], [2.8, 1.7]]) ROCKS.push([-712 + dx, mid(-712) + s * (half(-712) * 2 + 16) * .155, k]);       // boulders round the bridge piers
// Small spots that aren't on the chart, tucked along both banks. Anyone paddling by can find them. Same shape as SITES.
export const WILD = [];
{ const open = (q, a, d) => { const x = q.x - sin(a) * d, z = q.z - cos(a) * d; return shore(x, z) < -1.4 && !ROCKS.some(r => hypot(r[0] - x, r[1] - z) < r[2] + .8); };
  const add = (x, z, tx, tz) => { if (shore(x, z) > -4 || ROCKS.some(r => hypot(r[0] - x, r[1] - z) < r[2] + 2) || SITES.some(q => hypot(q.x - x, q.z - z) < 38) || WILD.some(q => hypot(q.x - x, q.z - z) < 26)) return;
    const q = { x, z, tx, tz }, a = Math.atan2(-(tx - x), -(tz - z)); let n = 0; for (let i = 0; i < 9; i++) for (let d = 9; d < 22; d += 1.6) n += open(q, a + (i / 8 - .5) * .74, d); if (n < 30) return;    // room to cast
    const rocky = shoalAt(x) > .25, deep = -height(tx, tz) > 3; WILD.push({ ...q, id: 'w' + WILD.length, name: rocky ? 'a rocky run' : abs(z - mid(x)) > half(x) + 8 ? HERE.lake ? 'the cove' : 'the creek' : deep ? 'a deep bank' : 'a quiet bank', like: PLACE === 'gorge' ? (rocky ? { rainbow: 5, brook: 4, smallmouth: 1 } : deep ? { brown: 4, rainbow: 3, smallmouth: 2 } : { rainbow: 4, brook: 3, smallmouth: 3 }) : PLACE === 'lure' ? (tz > mid(tx) + half(tx) + 8 ? { bluegill: 5, largemouth: 4, crappie: 3 } : deep ? { smallmouth: 4, crappie: 3, whitebass: 3 } : { bluegill: 5, largemouth: 4, smallmouth: 3 }) : rocky ? { smallmouth: 7, striper: 1 } : deep ? { largemouth: 3, smallmouth: 3, striper: 2 } : { largemouth: 6, smallmouth: 3 } }); };
  for (let i = 0; i < 64; i++) { const x = -725 + i * 23, side = i % 2 ? 1 : -1, way = i % 4 < 2 ? 1 : -1; let v = half(x) + 16; while (v > 0 && shore(x, mid(x) + side * v) > -11) v -= .5; const z = mid(x) + side * v; for (const w of [way, -way]) add(x, z, x + w * 13, mid(x + w * 13) + side * (v + 6)); }
  if (PLACE === 'shoals') { add(88, mid(92) - 106, 74, mid(70) - 78); add(128, mid(140) - 140, 158, mid(158) - 147); add(222, mid(222) - 143, 200, mid(200) - 154); } }
