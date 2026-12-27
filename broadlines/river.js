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
export const mid = x => 58 * sin(x * .0058) + 22 * sin(x * .0131 + 1.9);          // also written out in water.js
const slope = x => .3364 * cos(x * .0058) + .2882 * cos(x * .0131 + 1.9);
export const half = x => 40 + 8 * sin(x * .011 + 1) + 27 * bell(x + 330, 115) + 23 * bell(x - 300, 100);
export const ISLANDS = [{ name: 'Heron Island', x: -330, v: 5, rx: 88, rz: 17 }, { name: 'Cane Island', x: 292, v: -4, rx: 62, rz: 13 }, { name: '', x: 372, v: 10, rx: 20, rz: 6 }];
export const SHOALS = [{ x: -520, w: 40 }, { x: -92, w: 26 }, { x: 512, w: 40 }];
export const TRESTLE = -222, LANDING = { x: 4, v: 0 };
// the backwater: [x, distance across, half width]
const CREEK = [[62, -20, 13], [70, -75, 11], [92, -118, 10], [140, -146, 13], [186, -150, 27], [222, -146, 22]].map(([x, v, w]) => [x, mid(x) + v, w]);

export const shoalAt = x => { let s = 0; for (const o of SHOALS) s = max(s, bell(x - o.x, o.w)); return s; };
export const channel = x => 9 * sin(x * .017 + .6);                                // the deep line, kept clear of rocks
// the whole way down: the deep line, swinging wide of the islands. The chart draws this.
export const route = x => { let v = channel(x); for (const [at, reach, side] of [[-330, 88, -1], [320, 86, 1]]) { const k = 1 - smooth(reach, reach + 48, abs(x - at)); v += (side * half(x) * .66 - v) * k; } return v; };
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
export function height(x, z, s = shore(x, z)) {
  if (s > 0) return 1.25 * smooth(0, 5, s) + smooth(12, 110, s) * 15 * fbm(x * .012 + 9, z * .012) + (fbm(x * .2, z * .2) - .5) * .5 * smooth(1, 6, s);
  const deep = 3.6 + 1.7 * sin(x * .021 + 2) + bell(x - 650, 55) * 2.4 + bell(x + 650, 60) * 2 + bell(x - TRESTLE, 34) * 2.2, sh = shoalAt(x) * (abs(z - mid(x)) < half(x) + 6 ? 1 : 0);
  return -(deep + (.75 - deep) * sh) * smooth(0, 15, -s) - .02;
}

// Fishing water. at: where the canoe holds. to: the cover you cast toward. like: odds for each fish.
const S = (id, name, note, x, v, tx, tv, like) => ({ id, name, note, x, z: mid(x) + v, tx, tz: mid(tx) + tv, like });
export const SITES = [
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
  for (const o of SHOALS) for (let i = 0; i < 150; i++) { const x = o.x + (r() + r() - 1) * o.w * 1.25, v = (r() * 2 - 1) * half(x), z = mid(x) + v, s = .35 + r() ** 2.6 * 1.9; if (abs(v - channel(x)) > 5 + s && shore(x, z) < -1 && !SITES.some(q => hypot(q.x - x, q.z - z) < 6)) ROCKS.push([x, z, s]); }
  for (let i = 0; i < 700 && ROCKS.length < 620; i++) { const x = (r() * 2 - 1) * (END + 60), z = mid(x) + (r() < .5 ? -1 : 1) * (half(x) + r() * 12 - 7), d = shore(x, z); if (abs(d) < 2.2) ROCKS.push([x, z, .3 + r() ** 2 * 1.1]); } }

// Small spots that aren't on the chart, tucked along both banks. Anyone paddling by can find them. Same shape as SITES.
export const WILD = [];
{ const open = (q, a, d) => { const x = q.x - sin(a) * d, z = q.z - cos(a) * d; return shore(x, z) < -1.4 && !ROCKS.some(r => hypot(r[0] - x, r[1] - z) < r[2] + .8); };
  const add = (x, z, tx, tz) => { if (shore(x, z) > -4 || ROCKS.some(r => hypot(r[0] - x, r[1] - z) < r[2] + 2) || SITES.some(q => hypot(q.x - x, q.z - z) < 38) || WILD.some(q => hypot(q.x - x, q.z - z) < 26)) return;
    const q = { x, z, tx, tz }, a = Math.atan2(-(tx - x), -(tz - z)); let n = 0; for (let i = 0; i < 9; i++) for (let d = 9; d < 22; d += 1.6) n += open(q, a + (i / 8 - .5) * .74, d); if (n < 30) return;    // room to cast
    const rocky = shoalAt(x) > .25, deep = -height(tx, tz) > 3; WILD.push({ ...q, id: 'w' + WILD.length, name: rocky ? 'a rocky run' : z < mid(x) - half(x) - 8 ? 'the creek' : deep ? 'a deep bank' : 'a quiet bank', like: rocky ? { smallmouth: 7, striper: 1 } : deep ? { largemouth: 3, smallmouth: 3, striper: 2 } : { largemouth: 6, smallmouth: 3 } }); };
  for (let i = 0; i < 64; i++) { const x = -725 + i * 23, side = i % 2 ? 1 : -1, way = i % 4 < 2 ? 1 : -1; let v = half(x) + 16; while (v > 0 && shore(x, mid(x) + side * v) > -11) v -= .5; const z = mid(x) + side * v; for (const w of [way, -way]) add(x, z, x + w * 13, mid(x + w * 13) + side * (v + 6)); }
  add(88, mid(92) - 106, 74, mid(70) - 78); add(128, mid(140) - 140, 158, mid(158) - 147); add(222, mid(222) - 143, 200, mid(200) - 154); }
