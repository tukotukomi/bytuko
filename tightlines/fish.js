// The three fish: how they grow, how they fight, and how they look.
// They're drawn from code as hand-coloured engravings, and the same picture wraps the 3D fish.
import * as THREE from 'three';
import { rng } from './river.js';
import { U, GLSL } from './water.js';
const { sin, cos, abs, min, max, hypot, PI, floor, round } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// len: inches, smallest to biggest. k: pounds per cubic inch of length.
// taps: how many good pulls to land one, plus perLb for every pound. sweep: seconds from one end of the bar to the other.
// zone: size of the catching range. burst: how unevenly it runs.
export const FISH = {
  smallmouth: { name: 'Smallmouth Bass', latin: 'Micropterus dolomieu', plate: 1, len: [10, 22], k: .00053, taps: 3, perLb: .8, sweep: 1.6, zone: .25, burst: .18, jump: .8, note: 'Bronze, barred and all muscle. Holds behind rocks in quick water and jumps the moment it feels the hook.' },
  largemouth: { name: 'Largemouth Bass', latin: 'Micropterus salmoides', plate: 2, len: [11, 25], k: .00062, taps: 3, perLb: .6, sweep: 1.95, zone: .28, burst: .1, jump: .5, note: 'Lies up under docks, weeds and fallen trees. The jaw runs back past the eye, and a dark band runs down the side.' },
  striper: { name: 'Striped Bass', latin: 'Morone saxatilis', plate: 3, len: [18, 42], k: .00042, taps: 5, perLb: .28, sweep: 1.45, zone: .23, burst: .38, jump: 0, note: 'Runs the deep pools and chases bait early and late. Seldom jumps, just pulls hard and keeps pulling.' },
};
export const KINDS = Object.keys(FISH);
export const weigh = (kind, len) => FISH[kind].k * len ** 3;
// big: how much of the size range is on offer. Unmarked spots hold smaller fish.
export function hatch(kind, luck = 0, big = 1) { const f = FISH[kind], r = Math.random() ** (1.9 - luck * .9) * big, len = round((f.len[0] + (f.len[1] - f.len[0]) * r) * 4) / 4, lb = weigh(kind, len) * (.93 + Math.random() * .14); return { kind, len, lb }; }
// how that fish plays on the reeling bar. pace comes from the settings.
export function fight(fish, pace) { const f = FISH[fish.kind], big = (fish.len - f.len[0]) / (f.len[1] - f.len[0]); return { need: clamp(round(f.taps + fish.lb * f.perLb), 3, 13), sweep: f.sweep * (1.1 - big * .3) * pace.sweep, zone: f.zone * (1.05 - big * .2) + pace.zone, burst: f.burst }; }
export const lbs = w => { const oz = round(w * 16); return `${floor(oz / 16)} lb ${oz % 16} oz`; };
export const inches = l => { const q = round(l * 4), f = ['', '¼', '½', '¾'][q % 4]; return `${floor(q / 4)}${f} in`; };

// ---------- the drawings ----------
const FINE = 1.5, W = 1400, H = 620, X0 = 70, LEN = 1240, CY = 318;                    // facing left, nose at X0
const LOOK = {
  largemouth: { top: [[0, .012], [.04, .042], [.12, .078], [.22, .112], [.36, .134], [.5, .122], [.64, .088], [.76, .054], [.86, .043]], bot: [[0, .02], [.05, .056], [.12, .092], [.22, .124], [.36, .138], [.5, .126], [.64, .09], [.76, .054], [.86, .043]],
    back: '#454f2c', side: '#8c9654', low: '#d9d6ab', belly: '#f1ecd8', fin: '#7c8150', ray: '#474a2a', eye: '#b98a35', jaw: .152, jawY: .052, eyeAt: [.112, -.03, .0165],
    dorsal: [[.335, .02], [.37, .075], [.42, .085], [.47, .07], [.53, .036], [.56, .022]], soft: [[.56, .02], [.59, .085], [.64, .102], [.69, .085], [.725, .03]], anal: [[.62, .02], [.65, .085], [.69, .09], [.73, .05], [.75, .015]], tail: .105, fork: .034 },
  smallmouth: { top: [[0, .01], [.04, .036], [.12, .072], [.22, .102], [.36, .119], [.5, .109], [.64, .082], [.76, .054], [.86, .045]], bot: [[0, .014], [.05, .042], [.12, .072], [.22, .098], [.36, .114], [.5, .106], [.64, .08], [.76, .054], [.86, .045]],
    back: '#4d3d22', side: '#9a7c3e', low: '#cdb67c', belly: '#ece2c6', fin: '#94713c', ray: '#4f3a1d', eye: '#a8402c', jaw: .105, jawY: .036, eyeAt: [.112, -.024, .0165],
    dorsal: [[.325, .02], [.36, .055], [.42, .063], [.48, .058], [.53, .047], [.555, .045]], soft: [[.555, .045], [.59, .088], [.64, .1], [.69, .083], [.73, .025]], anal: [[.62, .02], [.65, .08], [.69, .086], [.73, .05], [.75, .015]], tail: .103, fork: .036 },
  striper: { top: [[0, .008], [.05, .034], [.13, .064], [.23, .092], [.37, .108], [.5, .1], [.64, .072], [.76, .043], [.86, .033]], bot: [[0, .014], [.05, .04], [.13, .068], [.23, .092], [.37, .106], [.5, .1], [.64, .072], [.76, .043], [.86, .033]],
    back: '#3d4c50', side: '#b4bbb2', low: '#dcdfd6', belly: '#f5f2e8', fin: '#8b958f', ray: '#4b5656', eye: '#d0b566', jaw: .098, jawY: .036, eyeAt: [.1, -.018, .0135],
    dorsal: [[.33, .015], [.36, .078], [.4, .09], [.45, .066], [.5, .026], [.525, .01]], soft: [[.56, .02], [.585, .085], [.63, .068], [.69, .04], [.725, .015]], anal: [[.61, .02], [.64, .082], [.68, .055], [.725, .022], [.735, .012]], tail: .125, fork: .062 },
};
const cr = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const p = (n) => pts[clamp(n, 0, pts.length - 1)][1], a = pts[i - 1], b = pts[i], t = (x - a[0]) / (b[0] - a[0]), m0 = (p(i) - p(i - 2)) / 2, m1 = (p(i + 1) - p(i - 1)) / 2, t2 = t * t, t3 = t2 * t; return a[1] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + b[1] * (3 * t2 - 2 * t3) + m1 * (t3 - t2); } return pts[pts.length - 1][1]; };
const px = x => X0 + x * LEN, py = y => CY + y * LEN, upY = (k, x) => -cr(LOOK[k].top, x) * smooth(-.012, .03, x), loY = (k, x) => cr(LOOK[k].bot, x) * smooth(-.012, .03, x);
const cache = {}, PEC = [14 - px(.21), 14 - py(0)];
// loose: leaves the side fin off the body and draws it in the empty top corner, so the 3D fish can flap it
export function drawFish(kind, loose = false) {
  const key = kind + loose; if (cache[key]) return cache[key];
  const o = LOOK[kind], c = document.createElement('canvas'); c.width = W * FINE; c.height = H * FINE; const g = c.getContext('2d'), r = rng(kind.length * 7 + 3); g.scale(FINE, FINE); g.lineJoin = g.lineCap = 'round';
  const line = (pts, col, w, a = 1) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](px(x), py(y))); g.stroke(); g.globalAlpha = 1; };
  // fins: a membrane, then its rays
  const fin = (base, tip, n, spiny, a = .82) => {                       // base(t), tip(t) in fish units
    g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, [x, y] = tip(t); let X = x, Y = y; if (spiny) { const s = abs(((t * n) % 1) - .5) * 2, b = base(t); X += (b[0] - x) * (1 - s) * .13; Y += (b[1] - y) * (1 - s) * .13; } g[i ? 'lineTo' : 'moveTo'](px(X), py(Y)); } for (let i = 20; i >= 0; i--) { const [x, y] = base(i / 20); g.lineTo(px(x), py(y)); } g.closePath();
    const [bx, by] = base(.5), [tx, ty] = tip(.5), gr = g.createLinearGradient(px(bx), py(by), px(tx), py(ty)); gr.addColorStop(0, o.fin); gr.addColorStop(1, o.low); g.globalAlpha = a; g.fillStyle = gr; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#38301f'; g.lineWidth = 2.6; g.stroke();
    for (let i = 0; i <= n; i++) { const t = i / n, b = base(t), p = tip(t); line([b, [(b[0] + p[0]) / 2 + .003, (b[1] + p[1]) / 2], p], o.ray, spiny ? 3.4 : 2, .85); if (!spiny && i < n) for (const q of [.33, .66]) { const t2 = (i + q) / n, b2 = base(t2), p2 = tip(t2); line([[b2[0] + (p2[0] - b2[0]) * .4, b2[1] + (p2[1] - b2[1]) * .4], p2], o.ray, 1.1, .6); } }
  };
  const along = (list, sgn) => { const a = list[0][0], b = list[list.length - 1][0], edge = x => sgn < 0 ? upY(kind, x) + .006 : loY(kind, x) - .006; return [t => { const x = a + (b - a) * t; return [x, edge(x)]; }, t => { const x = a + (b - a) * t, h = cr(list, x); return [x + h * .42, edge(x) + sgn * h]; }]; };
  fin(...along(o.soft, -1), 12, false); fin(...along(o.dorsal, -1), 9, true); fin(...along(o.anal, 1), 11, false);
  fin(t => [.855, (t * 2 - 1) * .042], t => { const s = t * 2 - 1; return [1 - (1 - abs(s) ** 1.6) * o.fork - .012 * abs(s) ** 8, s * o.tail]; }, 17, false, .9);
  const pel = kind === 'striper' ? .3 : .285; fin(t => [pel + t * .035, loY(kind, pel + t * .035) - .008], t => [pel + .04 + t * .07, loY(kind, pel) + .074 - t * .055], 6, false);
  // body
  const body = () => { g.beginPath(); for (let i = 0; i <= 120; i++) { const x = i / 120 * .87; g[i ? 'lineTo' : 'moveTo'](px(x), py(upY(kind, x))); } for (let i = 120; i >= 0; i--) { const x = i / 120 * .87; g.lineTo(px(x), py(loY(kind, x))); } g.closePath(); };
  g.save(); body(); g.clip();
  const gr = g.createLinearGradient(0, py(-.135), 0, py(.135)); [[0, o.back], [.2, o.back], [.44, o.side], [.63, o.low], [.8, o.belly], [1, o.belly]].forEach(s => gr.addColorStop(...s)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { const x = r() * .87, y = (r() - .5) * .27; g.globalAlpha = .05 + r() * .06; g.fillStyle = r() < .5 ? o.back : o.belly; g.beginPath(); g.ellipse(px(x), py(y), 8 + r() * 26, 4 + r() * 8, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
  const at = (x, k) => { const a = upY(kind, x), b = loY(kind, x); return a + (b - a) * k; };                                   // k: 0 along the back, 1 along the belly
  if (kind === 'largemouth') for (let i = 0; i < 420; i++) { const x = .2 + r() * .67, k = .47 + (r() + r() - 1) * (.085 + .025 * sin(x * 95)); g.globalAlpha = .34; g.fillStyle = '#29301c'; g.beginPath(); g.ellipse(px(x), py(at(x, k)), 9 + r() * 15, 4 + r() * 7, 0, 0, 7); g.fill(); }
  if (kind === 'largemouth') for (let i = 0; i < 150; i++) { const x = .22 + r() * .55; g.globalAlpha = .25; g.fillStyle = '#39401f'; g.beginPath(); g.arc(px(x), py(at(x, .62 + r() * .15)), 2.5 + r() * 3, 0, 7); g.fill(); }
  if (kind === 'smallmouth') { for (let b = 0; b < 10; b++) { const x0 = .225 + b * .064; for (let i = 0; i < 60; i++) { const k = .16 + r() * .56, w = .013 * (1 - abs(k - .42) * 1.1); g.globalAlpha = .2; g.fillStyle = '#33250f'; g.beginPath(); g.ellipse(px(x0 + (r() * 2 - 1) * w + sin(k * 9 + b) * .003), py(at(x0, k)), 4 + r() * 8, 7 + r() * 9, 0, 0, 7); g.fill(); } } for (const [a, b] of [[.045, .085], [.02, .065], [-.012, .034]]) line([[.128, a * .5 - .012], [.16, a * .75], [.196, b * .8]], '#3a2912', 8, .5); }
  if (kind === 'striper') for (let s = 0; s < 8; s++) { const k = .17 + s * .083, pts = []; for (let i = 0; i <= 90; i++) { const x = .205 + i / 90 * (s > 5 ? .42 : .655); pts.push([x, at(x, k) + (r() - .5) * .0014]); } line(pts, '#2b3335', 7.5, .82); for (let i = 0; i < 6; i++) { const q = floor(r() * 84); line(pts.slice(q, q + 2), o.side, 9, .7); } }
  // scales, then the engraver's hatching along back and belly
  for (let row = 0, y = -.14; y < .14; y += .0088, row++) for (let x = .205 + (row % 2) * .0058; x < .86; x += .0116) { const up = upY(kind, x), lo = loY(kind, x); if (y < up || y > lo) continue; g.globalAlpha = .3; g.strokeStyle = y < .02 ? '#1f2114' : '#6b6248'; g.lineWidth = 1.2; g.beginPath(); g.arc(px(x), py(y), 7.4, -1.25, 1.25); g.stroke(); if (y > -.07 && y < .06) { g.globalAlpha = .16; g.strokeStyle = '#fffbe8'; g.beginPath(); g.arc(px(x) - 2, py(y), 6, -1.1, .3); g.stroke(); } }
  for (let i = 0; i < 330; i++) { const x = .02 + i / 330 * .85, a = upY(kind, x), b = loY(kind, x), h = b - a; line([[x, a], [x + .008, a + h * (.1 + r() * .06)]], '#201d12', 1.3, .5); line([[x, b], [x + .009, b - h * (.09 + r() * .08)]], '#4e452f', 1.2, .5); }
  // lateral line
  { const p = []; for (let i = 0; i <= 60; i++) { const x = .2 + i / 60 * .66; p.push([x, at(x, .345 + .13 * smooth(.25, .8, x))]); } line(p, '#2b2818', 2, .55); }
  // head
  const hg = g.createLinearGradient(px(.02), 0, px(.23), 0); hg.addColorStop(0, o.back + '88'); hg.addColorStop(1, o.back + '00'); g.fillStyle = hg; g.fillRect(px(0), 0, .23 * LEN, H);
  for (let i = 0; i < 5; i++) line([[.165 + i * .003, -.05], [.186 + i * .004, -.01], [.178 + i * .004, .045]], '#2d2a1a', 1.2, .35);
  g.restore();
  // gill cover, cheek, jaw
  { const p = []; for (let i = 0; i <= 24; i++) { const a = -1.25 + i / 24 * 2.6; p.push([.15 + cos(a) * .062, .006 + sin(a) * .086]); } line(p, '#2a2416', 4.2, .9); line(p.map(([x, y]) => [x - .007, y]), '#fff6dc', 2, .3); const q = []; for (let i = 0; i <= 18; i++) { const a = -1 + i / 18 * 2.3; q.push([.122 + cos(a) * .044, .016 + sin(a) * .058]); } line(q, '#3a321f', 2.6, .6); if (kind !== 'striper') { g.globalAlpha = .75; g.fillStyle = '#23230f'; g.beginPath(); g.ellipse(px(.207), py(-.012), 9, 13, 0, 0, 7); g.fill(); g.globalAlpha = 1; } }
  { const e = o.jaw, y = o.jawY; g.fillStyle = o.side; g.globalAlpha = .95; g.beginPath(); g.moveTo(px(.002), py(.0)); g.quadraticCurveTo(px(e * .6), py(y * .25), px(e), py(y - .012)); g.quadraticCurveTo(px(e + .008), py(y + .004), px(e - .006), py(y + .009)); g.quadraticCurveTo(px(e * .5), py(y * .75), px(.0), py(.01)); g.closePath(); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#2a2416'; g.lineWidth = 2.8; g.stroke(); line([[.0, .011], [e * .5, y * .78], [e - .006, y + .009]], '#1c1810', 4.6); }
  { const [x, y, s] = o.eyeAt, R = s * LEN; const disc = (k, col) => { g.fillStyle = col; g.beginPath(); g.arc(px(x), py(y), R * k, 0, 7); g.fill(); }; disc(1.16, '#2a2416'); disc(1, o.eye); disc(.6, '#12100b'); g.strokeStyle = '#f7dfa0'; g.globalAlpha = .6; g.lineWidth = 2; g.beginPath(); g.arc(px(x), py(y), R * .78, 2.4, 5); g.stroke(); g.globalAlpha = 1; g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(px(x) - R * .25, py(y) - R * .3, R * .17, 0, 7); g.fill(); line([[.04, -.028], [.046, -.029]], '#1c1810', 5); }
  const side = () => fin(t => [.218 + t * .006, .022 + t * .03], t => [.325 - abs(t - .4) * .05, .012 + t * .078], 10, false, .92); if (loose) { g.save(); g.translate(...PEC); side(); g.restore(); } else side();
  body(); g.strokeStyle = '#2f281a'; g.lineWidth = 3.6; g.stroke();
  // wet light along the shoulder
  g.save(); body(); g.clip(); const hl = []; for (let i = 0; i <= 40; i++) { const x = .23 + i / 40 * .45; hl.push([x, at(x, .27)]); } line(hl, '#fffdf0', 9, .16); g.restore();
  return cache[key] = c;
}

// ---------- the 3D fish ----------
// The drawing wraps a rounded body with a hinged jaw, raised eyes and flapping side fins. The whole fish bends as it swims.
// Units: one fish length, nose at x = -.45. aX: how far the jaw carries a point, inside of the mouth, which side fin.
const VERT = GLSL + `attribute vec3 aX;uniform float uPh,uAmp,uCurl,uGape,uGill,uFin;uniform vec2 uHinge;uniform vec2 uPec;varying vec2 vUv;varying vec3 vW,vN;varying float vIn;
  void main(){vec3 p=position,n=normal;vUv=uv;vIn=aX.y;float t=p.x+.45;
    float a=uGape*.62*aX.x,ca=cos(a),sa=sin(a);vec2 q=p.xy-uHinge;p.xy=uHinge+vec2(ca*q.x-sa*q.y,sa*q.x+ca*q.y);        // the jaw drops
    p.z*=1.+uGill*.34*exp(-pow((t-.185)/.035,2.));                                                                   // the gills flare
    if(aX.z!=0.){float d=p.x-uPec.x,f=.55+.42*sin(uPh*.7+aX.z*.6);p.x=uPec.x+d*cos(f);p.z=aX.z*(uPec.y+d*sin(f));n=vec3(-sin(f),0.,aX.z*cos(f));}
    p.z+=uFin*sin(t*26.-uPh*1.5)*.012*smoothstep(.07,.2,abs(p.y));
    float e=.10+.95*t*t,w=6.2*t-uPh;p.z+=uAmp*e*sin(w)+uCurl*(t-.3)*(t-.3)*sign(t-.3);
    float s=uAmp*(1.9*t*sin(w)+6.2*e*cos(w))+2.*uCurl*abs(t-.3);n=normalize(vec3(n.x-s*n.z,n.y,n.z+s*n.x));
    vec4 m=modelMatrix*vec4(p,1.);vW=m.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*m;}`;
const FRAG = GLSL + `uniform sampler2D tMap;uniform float uFin,uPh,uShine;varying vec2 vUv;varying vec3 vW,vN;varying float vIn;
  void main(){vec4 t=texture2D(tMap,vUv);if(uFin>-.5){if(t.a<.4||(uFin>.5&&vUv.x<.16&&vUv.y>.75))discard;}
    vec3 c=t.rgb,N=normalize(vN),E=normalize(cameraPosition-vW);if(uFin>-.5&&dot(N,E)<0.)N=-N;
    if(vIn>.5)c=mix(vec3(.62,.27,.27),vec3(.34,.09,.12),smoothstep(.055,.03,vUv.x-.05));
    vec3 L=normalize(uSunDir*.5+E*.45+vec3(0.,.75,0.));float l=dot(N,L);
    float b=uFin>-.5?1.:l>.62?1.1:l>.22?.95:.74;c*=(uAmb*.74+uSunCol*.36)*b;                                            // three flat tones, like everything else
    if(uFin<-.5&&vIn<.5){float low=smoothstep(-.35,-.75,N.y);c=mix(c,c*.72+uTop*.24,low);                              // sky and river thrown back up at the belly
      float h=dot(N,normalize(E+vec3(0.,1.05,0.)))+(ns(vUv*vec2(150.,60.))-.5)*.05;c+=uSunCol*(smoothstep(.972,.976,h)*.34+smoothstep(.93,.934,h)*.09)*uShine;      // a wet shine, broken by the scales
      vec2 g=vUv*vec2(120.,54.);float k=h2(floor(g)),tw=sin(uPh*.6+k*40.);c+=uSunCol*step(.90,k)*step(.55,tw)*step(length(fract(g)-.5),.32)*smoothstep(.55,.85,h)*.42*uShine;}
    gl_FragColor=vec4(fogged(c,vW),1.);}`;
const wide = (k, x) => (loY(k, x) - upY(k, x)) / 2 * .62 * (1 - smooth(.55, .87, x) * .72) * (1 + .13 * Math.exp(-(((x - .165) / .05) ** 2)));
const mouthAt = (o, x) => { const e = o.jaw - .006; return x < e * .55 ? .011 + (o.jawY * .78 - .011) * x / (e * .55) : o.jawY * .78 + (o.jawY + .009 - o.jawY * .78) * (x - e * .55) / (e * .45); };
function shape(k) {
  const o = LOOK[k], e = o.jaw - .006, p = [], n = [], uv = [], ax = [], ix = [], A = 84, B1 = 14, B2 = 10;
  const vert = (x, y, z, nx, ny, nz, j = 0, inside = 0, f = 0, u = px(x), v = py(y)) => { const l = hypot(nx, ny, nz) || 1; p.push(x - .45, -y, z); n.push(nx / l, -ny / l, nz / l); uv.push(u / W, 1 - v / H); ax.push(j, inside, f); return p.length / 3 - 1; };
  const quad = (a, b, c, d) => ix.push(a, b, c, b, d, c);
  const half = x => { const a = upY(k, x), b = loY(k, x); return [(a + b) / 2, (b - a) / 2, wide(k, x)]; };
  for (const s of [-1, 1]) { let old = null; for (let i = 0; i <= A; i++) {
    const x = .003 + (i / A) ** 1.25 * .862, [m, h, w] = half(x), slope = (half(x + .004)[1] - half(max(.001, x - .004))[1]) / .008, xm = min(x, e), [mm, hm] = half(xm), qm = Math.acos(clamp((mm - mouthAt(o, xm)) / hm, -.96, .3)), jaw = 1 - smooth(e - .012, e + .035, x), row = [];
    const at = (q, j, inside) => vert(x, m - cos(q) * h * .97, s * sin(q) * w, -slope, -cos(q) / h, s * sin(q) / w * .8, j, inside);
    for (let j = 0; j <= B1; j++) row.push(at(qm * j / B1, 0, 0)); row.push(at(qm, 0, 1), at(qm, jaw, 1)); for (let j = 0; j <= B2; j++) row.push(at(qm + (PI - qm) * j / B2, jaw, 0));
    if (old) for (let j = 0; j < row.length - 1; j++) { if (j === B1 || j === B1 + 2) continue; if (j === B1 + 1 && x > e + .04) continue; quad(old[j], row[j], old[j + 1], row[j + 1]); } old = row; }
    const [ex, ey, er] = o.eyeAt, [m, h, w] = half(ex), ez = w * Math.sqrt(max(0, 1 - ((ey - m) / h) ** 2)) - er * .12; let prev = null;                      // eyes that stand proud of the head
    for (let i = 0; i <= 7; i++) { const f = i / 7 * PI / 2, row = []; for (let j = 0; j <= 18; j++) { const a = j / 18 * PI * 2, u = sin(f) * cos(a), v = sin(f) * sin(a); row.push(vert(ex + u * er * 1.12, ey + v * er * 1.12, s * (ez + cos(f) * er * .55), u, v, s * cos(f) * 1.6)); } if (prev) for (let j = 0; j < 18; j++) quad(prev[j], row[j], prev[j + 1], row[j + 1]); prev = row; } }
  const make = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.splice(0), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n.splice(0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.splice(0), 2)); g.setAttribute('aX', new THREE.Float32BufferAttribute(ax.splice(0), 3)); g.setIndex(ix.splice(0)); return g; };
  const sheet = (x0, x1, y0, y1, a, b, f, dx = 0, dy = 0) => { const q = p.length / 3; for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) { const x = x0 + (x1 - x0) * i / a, y = y0 + (y1 - y0) * j / b; vert(x, y, 0, 0, 0, 1, 0, 0, f, px(x) + dx, py(y) + dy); } for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const c = q + i * (b + 1) + j; quad(c, c + 1, c + b + 1, c + b + 2); } };
  const body = make(); sheet(.02, 1.03, -.24, .24, 60, 16, 0); const fins = make(); for (const s of [-1, 1]) sheet(.212, .335, .001, .1, 8, 4, s, ...PEC); const [m, h, w] = half(.221);
  const t = new THREE.CanvasTexture(drawFish(k, true)); t.anisotropy = 8; return { body, fins, pecs: make(), t, hinge: [e - .45, -(o.jawY + .009)], pec: [.221 - .45, w * Math.sqrt(1 - ((.037 - m) / h) ** 2) + .001] };
}
const shapes = {};
export function buildFish() {
  const root = new THREE.Group(), own = { uPh: { value: 0 }, uAmp: { value: .05 }, uCurl: { value: 0 }, uGape: { value: 0 }, uGill: { value: 0 }, uShine: { value: 1 }, uHinge: { value: new THREE.Vector2() }, uPec: { value: new THREE.Vector2() }, tMap: { value: null } };
  const mat = kind => new THREE.ShaderMaterial({ uniforms: { ...U, ...own, uFin: { value: kind } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }), none = new THREE.BufferGeometry();
  const body = new THREE.Mesh(none, mat(-1)), fins = new THREE.Mesh(none, mat(1)), pecs = new THREE.Mesh(none, mat(0)); for (const m of [body, fins, pecs]) { m.frustumCulled = false; root.add(m); }
  root.set = f => { const s = shapes[f.kind] ||= shape(f.kind); body.geometry = s.body; fins.geometry = s.fins; pecs.geometry = s.pecs; own.tMap.value = s.t; own.uHinge.value.set(...s.hinge); own.uPec.value.set(...s.pec); root.size = max(.42, f.len * .0254) * 1.5; root.grow(1); };   // half again life size, to read at a distance
  root.grow = k => root.scale.setScalar(root.size * k);
  // beat: tail beats a second. amp: how hard it swims. curl: bent to one side. gape: mouth, 0 to 1. gill: 0 to 1.
  root.swim = (dt, { beat = 1.5, amp = .05, curl = 0, gape = 0, gill = 0 }) => { own.uPh.value += dt * beat * PI * 2; const k = 1 - Math.exp(-dt * 9); for (const [u, v] of [['uAmp', amp], ['uCurl', curl], ['uGape', gape], ['uGill', gill]]) own[u].value += (v - own[u].value) * k; };
  root.set({ kind: 'largemouth', len: 15 }); root.visible = false; return root;
}
export const warmFish = () => { for (const k of KINDS) shapes[k] ||= shape(k); };
