// Banks, trees, rocks, the trestle, the landing, the canoe and the gulls. All of it is painted or built in code.
import * as THREE from 'three';
import { U, GLSL, toon } from './water.js';
import { PLACE, HERE, LANDING, END, MAPX, MAPZ, mid, half, shore, height, fbm, rng, ROCKS, SHOALS, SITES, ISLANDS, TRESTLE, shoalAt } from './river.js';
const { sin, cos, abs, min, max, hypot, PI, floor, round } = Math;

// ---------- painted plants ----------
// Rounded clumps in three flat tones: shade, leaf and light. The ink outline is added at the end of the frame.
const CW = 512, CH = 640, FINE = 1.5, COLS = 4, ROWS = 3;
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function dab(g, r, x, y, s, color) { g.fillStyle = color; g.beginPath(); const n = 5 + floor(r() * 3), o = r() * 7; for (let i = 0; i <= n; i++) { const a = o + i / n * PI * 2, k = s * (.55 + r() * .75); g[i ? 'lineTo' : 'moveTo'](x + cos(a) * k * 1.15, y + sin(a) * k * .8); } g.fill(); }
function limb(g, x0, y0, x1, y1, w0, w1, color, r) { g.fillStyle = color; g.beginPath(); const dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, bx = (r() - .5) * l * .14, m = (w0 + w1) / 2; g.moveTo(x0 + nx * w0, y0 + ny * w0); g.quadraticCurveTo((x0 + x1) / 2 + nx * m + bx, (y0 + y1) / 2 + ny * m, x1 + nx * w1, y1 + ny * w1); g.lineTo(x1 - nx * w1, y1 - ny * w1); g.quadraticCurveTo((x0 + x1) / 2 - nx * m + bx, (y0 + y1) / 2 - ny * m, x0 - nx * w0, y0 - ny * w0); g.fill(); }
function puff(g, x, y, q, flat, bumps, o, color) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, q * .86, q * .86 * flat, 0, 0, 7); for (let i = 0; i < bumps; i++) { const a = o + i / bumps * PI * 2, k = q * (.27 + .07 * sin(i * 2.4 + o)); g.moveTo(x + cos(a) * q * .8 + k, y + sin(a) * q * .8 * flat); g.arc(x + cos(a) * q * .8, y + sin(a) * q * .8 * flat, k, 0, 7); } g.fill(); }
const FALL = { 104: [17, 62, 43], 88: [33, 68, 47], 84: [44, 66, 50], 74: [48, 72, 56], 70: [51, 72, 54], 108: [64, 36, 37], 78: [24, 60, 45] };       // October on the lake: maples, hickories and birches turn, the pines don't
function clumps(g, r, list, { h, s, l, flat = .84, droop = 0, scale = 1 }) {
  if (HERE.fall && FALL[h]) [h, s, l] = FALL[h];
  list.sort((a, b) => a[1] - b[1]);
  for (const [x, y, R] of list) {
    const q = R * scale, o = r() * 7, n = max(7, round(q / 5.5)), k = (r() - .5) * 5, f = flat + droop * .12;
    puff(g, x, y + q * .05, q * 1.03, f, n, o, hsl(h + 14, s + 2, l - 15));                         // a line of shade under each clump
    puff(g, x, y, q, f, n, o, hsl(h + 8, s, l - 8 + k)); puff(g, x - q * .07, y - q * .15 * f, q * .84, f, n, o + 1, hsl(h, s + 3, l + k)); puff(g, x - q * .2, y - q * .36 * f, q * .5, f * .8, max(6, n - 4), o + 2, hsl(h - 9, s + 5, l + 11 + k));
    g.lineCap = 'round'; for (let i = 0; i < q / 7; i++) { const a = r() * 7, d = r() * q * .7, px = x + cos(a) * d, py = y + sin(a) * d * f; g.strokeStyle = hsl(h + 8, s, l - 11, .75); g.lineWidth = 2.6; g.beginPath(); g.arc(px, py, 5, .5, 2.6); g.stroke(); }     // a few leaf marks
  }
}
const PAINT = [
  // 0, 1: oaks
  ...[[104, 34, 36, 7], [88, 40, 39, 19]].map(([h, s, l, seed]) => (g, r) => { r = rng(seed); limb(g, 256, 640, 250, 330, 17, 9, '#4a4035', r); const c = []; for (let i = 0; i < 17; i++) { const a = r() * PI * 2, q = Math.sqrt(r()); const x = 256 + cos(a) * q * 160, y = 262 + sin(a) * q * 165; c.push([x, y, 58 + r() * 34]); if (i < 7) limb(g, 252, 420 - i * 12, x, y + 20, 6, 2, '#4a4035', r); } c.push([190, 440, 60], [330, 425, 62]); clumps(g, r, c, { h, s, l }); }),
  // 2: sycamore, white limbs showing through
  g => { const r = rng(5); const c = []; for (let i = 0; i < 15; i++) { const a = r() * PI * 2, q = Math.sqrt(r()); c.push([256 + cos(a) * q * 165, 235 + sin(a) * q * 175, 46 + r() * 30]); } clumps(g, r, c.slice(0, 8), { h: 84, s: 34, l: 38 }); limb(g, 262, 640, 246, 250, 16, 7, '#d8d0bd', r); for (const [x, y, w] of [[130, 230, 6], [380, 190, 6], [300, 90, 5], [190, 110, 5], [400, 330, 5], [110, 370, 5]]) limb(g, 252, y + 130, x, y, w, 1.5, '#cfc6b1', r); for (let i = 0; i < 60; i++) dab(g, r, 254 + (r() - .5) * 22, 330 + r() * 310, 5, i % 2 ? '#8e8369' : '#a39a80'); clumps(g, r, c.slice(8).map(q => [q[0], q[1], q[2] * .85]), { h: 74, s: 44, l: 46 }); },
  // 3, 4: loblolly pines
  ...[11, 23].map(seed => g => { const r = rng(seed); limb(g, 256, 640, 262, 60, 10, 3, '#5d4838', r); const c = []; for (let i = 0; i < 19; i++) { const y = 50 + i * 15, w = 26 + i * 5.2, x = 260 + (r() - .5) * 2 * w; c.push([x, y, 26 + r() * 16]); if (i > 3) limb(g, 260, y + 22, x, y, 3, 1, '#5d4838', r); } limb(g, 258, 420, 200, 405, 2.5, 1, '#5d4838', r); clumps(g, r, c, { h: 146, s: 26, l: 30, flat: .5, scale: 1.5 }); }),
  // 5: river birch, leaning and weeping
  g => { const r = rng(31); limb(g, 250, 640, 205, 220, 9, 4, '#8a6f58', r); limb(g, 258, 640, 320, 240, 8, 3, '#94785f', r); limb(g, 254, 640, 262, 190, 7, 3, '#7d6450', r); const c = []; for (let i = 0; i < 17; i++) c.push([256 + (r() - .5) * 310, 130 + r() * 270, 38 + r() * 26]); clumps(g, r, c, { h: 70, s: 46, l: 47, droop: 1 }); },
  // 6: southern magnolia in bloom, or up in the gorge, rhododendron
  PLACE === 'gorge' ? g => { const r = rng(43), c = [], q = []; for (let i = 0; i < 26; i++) { const x = 66 + r() * 380, y = 640 - 50 - r() * r() * 330; c.push([x, y, 50 + r() * 26]); if (i % 2) q.push([x + (r() - .5) * 60, y - 22 - r() * 30]); } clumps(g, r, c, { h: 138, s: 32, l: 29, droop: .4 }); for (const [x, y] of q) for (const [c2, k, n] of [['#b7588c', 1, 11], ['#e58cb6', .78, 9], ['#f8c3da', .42, 5]]) for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * 27 * k; dab(g, r, x + cos(a) * d, y + sin(a) * d * .8, 11, c2); } } : g => { const r = rng(43); limb(g, 256, 640, 256, 420, 12, 8, '#5b5348', r); const c = []; for (let i = 0; i < 26; i++) { const y = 70 + i * 19, w = min(150, 26 + i * 9); c.push([256 + (r() - .5) * 2 * w, y, 44 + r() * 14]); } clumps(g, r, c, { h: 134, s: 34, l: 27 }); for (let i = 0; i < 24; i++) { const y = 110 + r() * 430, w = min(140, 20 + (y - 70) * .4), x = 256 + (r() - .5) * 2 * w; for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + r(); dab(g, r, x + cos(a) * 7, y + sin(a) * 5, 6.5, k % 2 ? '#f4eee0' : '#ddd3c4'); } dab(g, r, x, y, 3, '#7d5a34'); } },
  // 7, 8: bankside shrubs, filling the whole width
  ...[[108, 34, 33, 3], [78, 40, 41, 8]].map(([h, s, l, seed]) => g => { const r = rng(seed); const c = []; for (let i = 0; i < 22; i++) c.push([70 + r() * 372, 640 - 60 - r() * r() * 300 - 20, 52 + r() * 30]); clumps(g, r, c, { h, s, l, droop: .5 }); }),
  // 9: river cane and grass
  g => { const r = rng(77); for (let i = 0; i < 64; i++) { const x = 60 + r() * 392, t = 250 + r() * 330, lean = (r() - .5) * 150; g.strokeStyle = hsl(...[[92, 36, 32], [78, 44, 43], [64, 52, 55]][floor(i / 22)] ); g.lineWidth = 15; g.beginPath(); g.moveTo(x, 644); g.quadraticCurveTo(x + lean * .2, 640 - t * .6, x + lean, 640 - t); g.stroke(); } },
  // 10: rocky shoals spider lilies
  g => { const r = rng(91); for (let i = 0; i < 44; i++) { const x = 90 + r() * 332; g.strokeStyle = hsl(...[[122, 32, 28], [106, 36, 37], [92, 42, 47]][floor(i / 15)]); g.lineWidth = 14; g.beginPath(); g.moveTo(x, 644); g.quadraticCurveTo(x, 440, x + (r() - .5) * 220, 330 + r() * 170); g.stroke(); } for (let i = 0; i < 6; i++) { const x = 92 + i * 66, y = 170 + ((i * 5) % 6) * 38; g.strokeStyle = '#6f8f4c'; g.lineWidth = 13; g.beginPath(); g.moveTo(256 + (x - 256) * .5, 600); g.quadraticCurveTo(x, 420, x, y); g.stroke(); for (const [c, w, L] of [['#ddd6c6', 34, 66], ['#fffdf4', 25, 62]]) for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + i; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * L, y + sin(a) * L * .8); g.stroke(); } g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(x, y, 36, 0, 7); g.fill(); g.fillStyle = '#e2b23c'; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); } },
  // 11: a great blue heron, waiting
  g => { const r = rng(2); g.lineCap = 'round'; const s = (c, w, p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); g.stroke(); }; s('#4b463e', 8, [268, 636, 262, 540, 272, 440]); s('#5a5449', 8, [306, 636, 310, 560, 296, 440]); g.fillStyle = '#6f7f8e'; g.beginPath(); g.moveTo(228, 330); g.bezierCurveTo(300, 280, 380, 370, 410, 500); g.bezierCurveTo(340, 480, 250, 470, 228, 330); g.fill(); for (let i = 0; i < 40; i++) { const k = r(); s(i % 2 ? '#53616f' : '#8d9ba6', 3, [250 + k * 80, 340 + k * 40 + r() * 30, 300 + k * 70, 380 + k * 40, 320 + k * 80, 430 + k * 50]); } s('#8794a0', 22, [240, 350, 170, 290, 220, 220, 250, 170, 214, 130]); s('#c9cdca', 9, [238, 350, 166, 292, 214, 222, 242, 172, 210, 136]); g.fillStyle = '#d9d8d0'; g.beginPath(); g.ellipse(204, 122, 26, 15, -.1, 0, 7); g.fill(); g.fillStyle = '#c99b3e'; g.beginPath(); g.moveTo(184, 114); g.lineTo(88, 134); g.lineTo(186, 131); g.fill(); s('#2c3038', 7, [196, 112, 230, 104, 276, 124]); g.fillStyle = '#23211d'; g.beginPath(); g.arc(196, 119, 3.5, 0, 7); g.fill(); },
];
function atlas() {
  const c = document.createElement('canvas'); c.width = CW * COLS * FINE; c.height = CH * ROWS * FINE; const g = c.getContext('2d'); g.scale(FINE, FINE); g.lineCap = 'round';
  PAINT.forEach((f, i) => { g.save(); g.beginPath(); g.rect((i % COLS) * CW + 4, floor(i / COLS) * CH + 4, CW - 8, CH - 4); g.clip(); g.translate((i % COLS) * CW, floor(i / COLS) * CH); f(g, rng(i + 1)); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; t.anisotropy = 8; return t;
}

// One quad per plant, always turned to face you.
function plantMaterial(tex) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uTex: { value: tex } }, side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,     // soft edges, but the page never shows through them
    vertexShader: `uniform float uTime;attribute vec4 aAt;attribute vec4 aLook;varying vec2 vU;varying vec3 vW;varying vec3 vL;varying vec2 vS;
      void main(){vec3 p=aAt.xyz;vec3 to=cameraPosition-p;to.y=0.;to=normalize(to);vec3 rt=vec3(to.z,0.,-to.x);float h=aAt.w,w=h*aLook.y;
      float sway=sin(uTime*.9+p.x*.3+p.z*.2)*.012*h*position.y*position.y;
      vec3 q=p+rt*(position.x*w+sway)+vec3(0.,position.y*h,0.);
      float c=mod(aLook.x,${COLS}.),r=floor(aLook.x/${COLS}.+.01);float ux=aLook.z>0.?position.x+.5:.5-position.x;
      vU=vec2((c+clamp(ux,.008,.992))/${COLS}.,1.-(r+1.-clamp(position.y,.004,.99))/${ROWS}.);vW=q;vS=vec2(position.x*2.,position.y);vL=vec3(abs(aLook.z),aLook.w,dot(rt,cameraPosition-p)*0.);
      vec3 rr=rt;vL.z=rr.x;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: GLSL + `uniform sampler2D uTex;varying vec2 vU;varying vec3 vW;varying vec3 vL;varying vec2 vS;
      void main(){vec4 t=texture2D(uTex,vU);float a=t.a;a=(a-.42)/max(fwidth(a),.001)+.5;if(a<.02)discard;vec3 c=t.rgb/max(t.a,.01);
      c*=vL.x;c.r*=.95+vL.y*.09;c.b*=1.-vL.y*.08;c*=mix(.8,1.,smoothstep(.10,.13,vS.y));
      c*=uAmb*.80+uSunCol*.27;
      gl_FragColor=vec4(fogged(c,vW),clamp(a,0.,1.));}` });
}
export function buildPlants(scene) {
  const r = rng(12), N = 14, W = (END + 170) * 2, lots = Array.from({ length: N }, () => []);
  const put = (x, z, h, cell, wide = .8, shade = 1, y = height(x, z)) => lots[max(0, min(N - 1, floor((x + W / 2) / W * N)))].push([x, y - .05 * h * (cell < 9 ? .4 : .6), z, h, cell, wide, (r() < .5 ? -1 : 1) * shade * (.82 + r() * .3), r() * 2 - .7]);
  const clear = (x, z) => abs(x - TRESTLE) < 7 || hypot(x - 6, z - mid(6) - half(6) - 6) < 11;
  for (let i = 0; i < 15000; i++) {                                       // woods, thickest where you can see them
    const x = (r() - .5) * W, v = (r() * 2 - 1), off = half(x) + r() ** 1.9 * 150, z = mid(x) + (v < 0 ? -1 : 1) * off, s = shore(x, z); if (s < 2.5 || abs(z) > MAPZ - 8 || clear(x, z)) continue;
    if (HERE.peak && s > 24 && (abs(height(x + 3, z) - height(x - 3, z)) > 7 || abs(height(x, z + 3) - height(x, z - 3)) > 7)) { r(); r(); continue; }      // nothing grows on bare cliff
    const k = r(), pine = fbm(x * .02 + 5, z * .02) + (s > 25 ? .13 : -.14);
    if (PLACE === 'gorge' && s < 12 && k < .38) put(x, z, 3.4 + r() * 2, 6, 1.3); else if (s < 9 && k < .45) put(x, z, 4 + r() * 3.5, 7 + (r() < .5), 1.25);
    else if (s < 16 && k < .7) put(x, z, 10 + r() * 6, r() < .4 ? 2 : 5, .85);
    else if (pine > .56) put(x, z, 17 + r() * 9, 3 + (r() < .5), .72);
    else put(x, z, 12 + r() * 8, r() < .16 ? 2 : r() < .5 ? 0 : 1, .85);
  }
  for (let i = 0; i < 9000; i++) {                                        // the water's edge: shrubs, cane and grass
    const x = (r() - .5) * W, z = mid(x) + (r() < .5 ? -1 : 1) * (half(x) + r() * 16 - 7), s = shore(x, z); if (s < -.7 || s > 5 || clear(x, z)) continue;
    if (s < 1.6) { if (fbm(x * .06, z * .06 + 4) > .44) put(x, z, .9 + r() * 1.3, 9, 1.05); } else put(x, z, 2.2 + r() * 2.6, 7 + (r() < .5), 1.3);
  }
  for (const { x: cx, v: cv, rx, rz } of ISLANDS) for (const [w, d] of [[rx + 4, rz + 1]]) for (let i = 0; i < w * 9; i++) {     // islands
    const x = cx + (r() * 2 - 1) * w, z = mid(x) + cv + (r() * 2 - 1) * d, s = shore(x, z); if (s < -.6) continue;
    if (s < 1.2) put(x, z, 1 + r() * 1.2, 9, 1.05); else if (s < 3) put(x, z, 2.5 + r() * 2.5, 7 + (r() < .5), 1.25); else if (r() < .35) put(x, z, 8 + r() * 7, r() < .5 ? 5 : r() < .5 ? 0 : 2, .85);
  }
  if (PLACE === 'shoals') for (let i = 0; i < 3500; i++) { const x = 60 + r() * 185, z = mid(x) - 60 - r() * 130, s = shore(x, z); if (s < -3.5 || s > 9) continue; if (s < .4) { if (r() < .5) put(x, z, .7 + r() * .9, 9, 1.1, 1, max(-.25, height(x, z))); } else if (s < 4) put(x, z, 2 + r() * 2.5, 7 + (r() < .5), 1.3); else put(x, z, 9 + r() * 7, r() < .5 ? 5 : 1, .85); }
  if (PLACE === 'shoals') for (const [x, z, s] of ROCKS) if (shoalAt(x) > .3 && r() < .5) for (let k = 0; k < 3; k++) { const a = r() * 7; put(x + cos(a) * s * .9, z + sin(a) * s * .9, .95 + r() * .5, 10, .85, 1.08, -.06); }
  if (PLACE === 'shoals') for (const [x, v] of [[-7, 9], [21, 12], [27, 7]]) put(x, mid(x) + half(x) + v, 10 + r() * 3, 6, .8, 1.05);

  const mat = plantMaterial(atlas()), quad = new THREE.PlaneGeometry(1, 1, 1, 3).translate(0, .5, 0);
  lots.forEach((lot, i) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.instanceCount = lot.length;
    const a = new Float32Array(lot.length * 4), b = new Float32Array(lot.length * 4); lot.forEach((p, n) => { a.set(p.slice(0, 4), n * 4); b.set(p.slice(4), n * 4); });
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aLook', new THREE.InstancedBufferAttribute(b, 4));
    const cx = (i + .5) / N * W - W / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 8, mid(cx)), HERE.peak ? 420 : 235); scene.add(new THREE.Mesh(g, mat));
  });
}

// ---------- ground ----------
// Mountains: treetops seen from a distance as rounded crowns, and bare granite wherever it's too steep for them.
const SLOPE = `
      float up=normalize(vN).y,px=length(fwidth(vW.xz));float stone=step(up+(n2-.5)*.10,.60)*step(20.,vS);
      if(vS>17.5&&stone<.5){ vec2 q=vW.xz/6.2,id=vec2(0.);float best=9.;vec2 at=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=floor(q)+vec2(float(i),float(j)),o=g+.5+(vec2(h2(g),h2(g+7.3))-.5)*.75;float d=length(q-o);if(d<best){best=d;id=g;at=q-o;}}
        float k=h2(id+3.1),pat=fb(vW.xz*.012);vec3 a=${HERE.fall ? 'k<.22?vec3(.72,.26,.15):k<.48?vec3(.86,.47,.16):k<.68?vec3(.90,.67,.24):k<.84?vec3(.52,.50,.22):vec3(.17,.31,.24)' : 'k<.3?vec3(.24,.40,.19):k<.62?vec3(.33,.49,.21):k<.82?vec3(.45,.58,.25):vec3(.14,.30,.22)'};
        a=mix(a,vec3(.16,.31,.24),step(.58,pat)*.75);float lit=dot(at,normalize(vec2(-.6,-.5)))+(.5-best)*.7;a*=mix(lit>.42?1.22:lit>.06?1.:.74,1.,smoothstep(1.2,4.5,px));c=mix(c,a,step(26.,vS+n*8.)); }
      if(stone>.5){ float col=vW.x*.9+vW.z*.35,seam=fb(vec2(col*.16,vW.y*.018)),crack=fb(vec2(col*.03+5.,vW.y*.13));vec3 g=mix(vec3(.72,.67,.60),vec3(.84,.79,.70),step(.52,seam));g=mix(g,vec3(.50,.48,.47),step(.64,seam));g=mix(g,vec3(.60,.52,.45),step(.62,crack)*.7);g=mix(g,vec3(.38,.44,.27),step(.69,fb(vW.xz*.11+vW.y*.05))*step(.33,up));c=mix(c,g,stone); }`;
export function buildLand(scene) {
  const vs = [], wide = HERE.peak ? 430 : 238, [fine0, fine1] = HERE.lake ? [50, 178] : [0, 82]; for (let v = -wide; v <= wide;) { vs.push(v); const a = abs(v + (v < 0 ? .01 : 0)); v += a < fine0 ? 14 : a < fine1 ? 2.5 - .5 * !HERE.lake : a < (HERE.peak ? 270 : 190) ? 5 : 12; }
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'attribute float aS;varying float vS;varying vec3 vW,vN;void main(){vS=aS;vN=normal;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: GLSL + `varying float vS;varying vec3 vW,vN;void main(){float n=fb(vW.xz*.5),n2=fb(vW.xz*2.7);
      vec3 clay=mix(vec3(.72,.47,.32),vec3(.86,.66,.45),step(.52,n2)),grass=mix(vec3(.40,.50,.22),vec3(.55,.62,.28),step(.5,n)),floor_=mix(vec3(.29,.33,.20),vec3(.36,.39,.23),step(.5,n2));
      vec3 c=mix(clay,grass,step(2.1,vS+n*2.4-1.));c=mix(c,floor_,step(11.,vS+n*4.));${HERE.peak ? SLOPE : ''}c*=mix(.62,1.,step(.12,vW.y+n2*.08));
      float l=dot(normalize(vN),uSunDir);c*=uAmb*.86+uSunCol*(l>.55?.44:l>.15?.28:.1);gl_FragColor=vec4(fogged(c,vW),1.);}` });
  const N = 12, X0 = -930, STEP = 3.1, per = 50;
  for (let c = 0; c < N; c++) {
    const pos = [], nor = [], S = [], idx = [], w = vs.length;
    for (let i = 0; i <= per; i++) { const x = X0 + (c * per + i) * STEP; for (const v of vs) { const z = mid(x) + v, s = shore(x, z), y = height(x, z, s), e = 1.2, nx = y - height(x + e, z), nz = y - height(x, z + e), l = hypot(nx, e, nz); pos.push(x, y, z); nor.push(nx / l, e / l, nz / l); S.push(s); } }
    for (let i = 0; i < per; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j; if (S[a] < -9 && S[a + 1] < -9 && S[a + w] < -9) continue; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(idx); scene.add(new THREE.Mesh(g, mat));
  }
  // far hills, washed in at the edge of sight. In the mountains, three blue ridges one behind another, that drift with you.
  const ridges = HERE.peak ? [[1010, 215, 90, .62, 21], [900, 150, 74, .42, 9], [800, 92, 60, .2, 2]] : [[860, 10, 24, .35, 2]];
  ridges.forEach(([R, low, vary, air, seed], n) => {
    const hp = [], hi = [], M = 220, turn = HERE.peak ? 5.5 : 64; for (let i = 0; i <= M; i++) { const a = i / M * PI * 2, w = min(1, (M - i) / 14), q = i / M * turn * (HERE.peak ? 3 : 1), y = low + vary * (HERE.peak ? 1.7 : 1) * (fbm(q, seed) * w + fbm(q - turn * (HERE.peak ? 3 : 1), seed) * (1 - w)); hp.push(cos(a) * R, -6, sin(a) * R * (HERE.peak ? .84 : .72), cos(a) * R, y, sin(a) * R * (HERE.peak ? .84 : .72)); if (i < M) hi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setIndex(hi);
    const base = HERE.fall ? 'vec3(.42,.40,.36)' : 'vec3(.30,.44,.36)', hills = new THREE.Mesh(hg, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, depthWrite: !HERE.peak, vertexShader: `varying vec3 vW;void main(){vW=position${HERE.peak ? '+vec3(cameraPosition.x*.82,0.,0.)' : ''};gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);${HERE.peak ? 'gl_Position.z=gl_Position.w*.99999;' : ''}}`, fragmentShader: GLSL + `varying vec3 vW;void main(){vec3 c=mix(${base}*uAmb,mix(uTop,uMid,.4),${air.toFixed(2)});vec3 d=normalize(vW-cameraPosition);d.y=.02;${HERE.peak ? 'c=mix(c,mix(uMid,uTop,.35)*1.06,mix(.62,.08,smoothstep(10.,170.,vW.y)));' : 'c=mix(c,skyCol(normalize(d)),.32);'}gl_FragColor=vec4(c,1.);}` }));
    hills.frustumCulled = false; hills.renderOrder = HERE.peak ? 6 + n : -9; scene.add(hills);
  });
}

// ---------- textures for solid things ----------
function canvasTex(w, h, paint, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; }
const wood = (base, dark, light, seed, planks = 1) => (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h); for (let p = 0; p < planks; p++) { const x0 = p * w / planks, pw = w / planks; g.globalAlpha = .12; g.fillStyle = r() < .5 ? dark : light; g.fillRect(x0, 0, pw, h); for (let i = 0; i < 9 / planks + 1; i++) { g.globalAlpha = .28; g.strokeStyle = r() < .6 ? dark : light; g.lineWidth = 1.5 + r() * 2; const x = x0 + r() * pw, k = (r() - .5) * 8; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + k, h * .3, x - k, h * .7, x, h); g.stroke(); } if (planks > 1) { g.globalAlpha = .7; g.fillStyle = dark; g.fillRect(x0, 0, 3, h); } } g.globalAlpha = 1; };
const lambert = toon;

// Rocks, snags and cattails are scattered in the hundreds, the whole length of the river. Only the ones in view, or in view in the water's mirror, are sent to be drawn.
const crowds = [], view = new THREE.Frustum(), viewM = new THREE.Matrix4(), ball = new THREE.Sphere();
export function scatter(scene, geometry, material, places) {
  const m = new THREE.InstancedMesh(geometry, material, places.length), all = new Float32Array(places.length * 16), balls = []; geometry.computeBoundingSphere();
  places.forEach((p, i) => { p.toArray(all, i * 16); m.setMatrixAt(i, p); balls.push(geometry.boundingSphere.clone().applyMatrix4(p)); });
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m); crowds.push({ m, all, balls, shown: places.map((_, i) => i) }); return m;
}
export function sift(camera) {
  view.setFromProjectionMatrix(viewM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const c of crowds) {
    const { m, all, balls, shown } = c, to = m.instanceMatrix; let n = 0, changed = false;
    for (let i = 0; i < balls.length; i++) { ball.copy(balls[i]); if (!view.intersectsSphere(ball)) { ball.center.y *= -1; if (!view.intersectsSphere(ball)) continue; } if (shown[n] !== i) { shown[n] = i; changed = true; for (let k = 0; k < 16; k++) to.array[n * 16 + k] = all[i * 16 + k]; } n++; }
    if (changed) { to.clearUpdateRanges(); to.addUpdateRange(0, n * 16); to.needsUpdate = true; } m.count = n; m.visible = n > 0;
  }
}

export function buildRocks(scene) {
  const tex = canvasTex(256, 256, (g, w, h) => { const r = rng(6); g.fillStyle = '#9a9284'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.globalAlpha = .3; dab(g, r, r() * w, r() * h, 7 + r() * 13, ['#6f6a5e', '#b9b09c', '#857a68', '#7c8068', '#a8937c'][floor(r() * 5)]); } g.globalAlpha = 1; });
  const mat = lambert({ map: tex, vertexColors: true }), d = new THREE.Object3D();
  for (let k = 0; k < 4; k++) {
    const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, col = []; const o = k * 9 + 2;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const m = .62 + .55 * fbm(x * 1.4 + o, y * 1.4 + z * 1.7 + o) + .16 * fbm(x * 4 + o, z * 4 - y * 3); y = y > .45 ? .45 + (y - .45) * .45 : y; p.setXYZ(i, x * m * 1.25, y * m * .72, z * m); const wet = min(1, max(0, (y * m * .72 - .02) * 6)); col.push(.42 + .58 * wet, .40 + .6 * wet, .36 + .62 * wet); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); { const q = new THREE.Vector3(), nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { q.set(p.getX(i), p.getY(i) * 1.6, p.getZ(i)).normalize(); nn.setXYZ(i, q.x, q.y, q.z); } }       // rounded, so the light falls in clean bands
    const mine = ROCKS.filter((_, i) => i % 4 === k); if (!mine.length) continue;
    scatter(scene, g, mat, mine.map(([x, z, s], i) => { d.position.set(x, max(-.12 * s, height(x, z) - .1), z); d.rotation.y = i * 2.4; d.scale.set(s, s * (.8 + (i * .37 % 1) * .5), s); d.updateMatrix(); return d.matrix.clone(); }));
  }
}

const tube = (pts, r, seg = 24, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rad);
export function buildLandmarks(scene) {
  const old = lambert({ map: canvasTex(128, 256, wood('#8b7a63', '#3f3529', '#b9a789', 3)) }), rust = lambert({ map: canvasTex(128, 128, wood('#6e4a3a', '#37251f', '#96664c', 9)) }), stone = lambert({ map: canvasTex(128, 128, (g, w, h) => { const r = rng(8); g.fillStyle = '#a39a87'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = `hsl(${36 + r() * 10},${9 + r() * 8}%,${50 + r() * 16}%)`; g.fillRect(x * 40 + (y % 2) * 20 + 1, y * 16 + 1, 38, 14); } }, 1, 2) });
  const box = (m, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0, to = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
  const post = (x, z, top, r = .16, m = old) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r * .9, r, top + 3, 9), m); o.position.set(x, (top - 3) / 2, z); o.rotation.z = (x * 7 % 1) * .03; scene.add(o); };
  if (PLACE === 'shoals') { // the railroad trestle
    const x = TRESTLE, c = mid(x), L = 188, y = 9.5; box(rust, .5, 1.7, L, x - 1.5, y, c); box(rust, .5, 1.7, L, x + 1.5, y, c); const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(4.6, .25, .32), old, 210), d = new THREE.Object3D(); for (let i = 0; i < 210; i++) { d.position.set(x, y + 1, c - L / 2 + i * .9); d.updateMatrix(); ties.setMatrixAt(i, d.matrix); } ties.frustumCulled = false; scene.add(ties);
    for (const s of [-.75, .75]) box(rust, .1, .16, L, x + s, y + 1.2, c);
    for (let v = -66; v <= 66; v += 22) { const p = box(stone, 4.6, 14, 2.6, x, 1.6, c + v); p.scale.x = 1; box(stone, 5.4, .6, 3.2, x, 8.4, c + v); }
    for (const v of [-7, 0, 6, 13]) post(x + 9, c + v, 1.1 + (v * 3 % 2) * .5, .22);                 // stubs of the bridge before it
  }
  { // the landing: dock, steps and a jon boat pulled up on the bank
    const x = 6; let z = mid(x) + (HERE.lake ? 70 : 12); while (shore(x, z) < 0) z += .3; const e = z; const plank = lambert({ map: canvasTex(256, 256, wood('#a08d72', '#4a3e30', '#cdbb9b', 14, 1), 1, 1) });
    for (let i = 0; i < 38; i++) box(plank, 2.2 + (i * 7 % 3) * .05, .07, .27, x, .78, e + 2 - i * .3, 0, 0, (i * 13 % 5 - 2) * .004);
    for (let i = 0; i < 4; i++) for (const s of [-1.1, 1.1]) post(x + s, e + 1 - i * 3.3, i === 3 ? 1.9 : 1.35, .15);
    for (let i = 0; i < 12; i++) box(plank, .27, .07, 2, x - 1.3 - i * .3, .78, e - 8.4); for (const q of [-2.6, -4.7]) for (const s of [-1, 1]) post(x + q, e - 8.4 + s, 1.4, .15);
    const jon = new THREE.Group(), green = lambert({ color: '#5d6a4a', side: THREE.DoubleSide }); box(green, 1.3, .05, 3.4, 0, .1, 0, 0, 0, 0, jon); for (const s of [-1, 1]) box(green, .05, .45, 3.4, s * .7, .3, 0, 0, 0, -s * .18, jon); box(green, 1.4, .5, .05, 0, .32, 1.7, 0, 0, 0, jon); box(green, 1.4, .5, .05, 0, .36, -1.75, 0, -.5, 0, jon); for (const q of [-.7, .6]) box(plank, 1.3, .05, .35, 0, .42, q, 0, 0, 0, jon); jon.position.set(x + 7, height(x + 7, e + 1.8) + .05, e + 1.8); jon.rotation.y = 2.5; scene.add(jon);
  }
  if (PLACE === 'gorge') buildGorge(scene, box, post, old, lambert);
  if (PLACE === 'lure') buildLure(scene, box, post, old, lambert);
  if (PLACE === 'shoals') { // Sycamore Bend: the tree in the water
    const pale = lambert({ map: canvasTex(64, 256, wood('#b7ab93', '#6c604c', '#e2d9c4', 21), 1, 3) }), s = SITES.find(q => q.id === 'bend'), x = s.tx, z = s.tz, t = new THREE.Group();
    t.add(new THREE.Mesh(tube([[3, 1.5, 15], [1.5, .9, 7], [0, .35, 0], [-1.4, -.4, -7]], .42, 30, 10), pale));
    for (const [a, b, c, r] of [[[.4, .5, 2], [2.4, 1.7, 0], [3.6, 2.5, -3], .15], [[0, .3, -1], [-2.3, 1.2, -2], [-4.3, 1.5, -4], .14], [[-.3, .2, -3], [.8, 1.1, -5], [1.3, 2.1, -7.4], .1], [[1, .7, 5], [-1, 1.6, 4.4], [-2.4, 2.7, 3], .1], [[-2.3, 1.2, -2], [-3, 1.9, -1], [-3.4, 2.6, -.4], .06]]) t.add(new THREE.Mesh(tube([a, b, c], r, 12, 7), pale));
    t.position.set(x, 0, z); scene.add(t);
  }
}

// ---------- the mountains ----------
const inland = (x, side, back) => { let v = half(x); while (shore(x, mid(x) + side * v) < back && v < 420) v += 1; return mid(x) + side * v; };
const granite = lambert => lambert({ vertexColors: true, map: canvasTex(256, 512, (g, w, h) => { const r = rng(61); g.fillStyle = '#efe6d6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.globalAlpha = .4; g.fillStyle = ['#b7ab9b', '#cfc3b0', '#9c948b', '#d9c4a4'][floor(r() * 4)]; const x = r() * w, l = 40 + r() * 260, y = r() * h; g.fillRect(x, y, 3 + r() * 12, l); } g.globalAlpha = .55; g.strokeStyle = '#75695f'; for (let i = 0; i < 9; i++) { g.lineWidth = 2 + r() * 3; g.beginPath(); let y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y += (r() - .5) * 16); g.stroke(); } g.globalAlpha = 1; }, 3, 2) });
// a tower of weathered rock: rings: [height, radius]
function tower(rings, seed, seg = 40) {
  const p = [], c = [], uv = [], ix = [], rows = 34, H = rings[rings.length - 1][0], at = y => { let i = 1; while (i < rings.length - 1 && y > rings[i][0]) i++; const [a, ra] = rings[i - 1], [b, rb] = rings[i], k = min(1, max(0, (y - a) / (b - a))); return ra + (rb - ra) * k; };
  for (let j = 0; j <= rows + 1; j++) { const top = j > rows, y = top ? H + .5 : j / rows * H; for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2, q = fbm(cos(a) * 1.6 + seed, sin(a) * 1.6 + y * .035), ledge = fbm(y * .22 + seed, 4 + cos(a)) > .56 ? 1.07 : 1, r = top ? 0 : at(y) * (.74 + .5 * q) * ledge; p.push(cos(a) * r, y, sin(a) * r); const l = .8 + .28 * fbm(cos(a) * 5 + seed, y * .02); c.push(l, l * .97, l * .93); uv.push(i / seg, y / H); if (j <= rows && i < seg) { const n = j * (seg + 1) + i; ix.push(n, n + seg + 1, n + 1, n + 1, n + seg + 1, n + seg + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function buildGorge(scene, box, post, old, lambert) {
  const rock = granite(lambert);
  { // the chimney: a freestanding column of granite in front of the north wall, with stairs up the gap and a flag on top
    const x = 96, z = inland(x, -1, 52), y = height(x, z) - 9, H = 72, t = new THREE.Group(); t.add(new THREE.Mesh(tower([[0, 12], [16, 9.6], [30, 8.2], [42, 8.8], [56, 8], [66, 8.6], [H, 7]], 3), rock)); t.position.set(x, y, z); scene.add(t);
    box(old, .16, 9, .16, 0, H + 4.4, 0, 0, 0, 0, t); const flag = new THREE.Mesh(new THREE.PlaneGeometry(5, 3, 10, 1), lambert({ side: THREE.DoubleSide, map: canvasTex(190, 100, (g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f6f1e6' : '#b8342f'; g.fillRect(0, i * h / 13, w, h / 13 + 1); } g.fillStyle = '#2f4470'; g.fillRect(0, 0, w * .4, h * 7 / 13); g.fillStyle = '#f6f1e6'; for (let i = 0; i < 9; i++) for (let j = 0; j < (i % 2 ? 5 : 6); j++) g.fillRect(4 + j * 12 + (i % 2) * 6, 3 + i * 5.6, 3, 3); }) })); { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, sin((p.getX(i) + 2.5) * 1.6) * .3 * (p.getX(i) + 2.5) / 5); flag.geometry.computeVertexNormals(); } flag.position.set(2.6, H + 7.3, 0); t.add(flag);
    const zb = inland(x + 4, -1, 66), rail = new THREE.Vector3(x, y + H + .2, z - 5), wall = new THREE.Vector3(x + 5, max(y + H - 6, height(x + 5, zb - 16)), zb - 16), d = wall.clone().sub(rail), l = d.length(), br = new THREE.Group(); box(old, 1.6, .22, l, 0, 0, l / 2, 0, 0, 0, br); for (const s of [-.75, .75]) { box(old, .1, .1, l, s, 1.15, l / 2, 0, 0, 0, br); for (let i = 0; i <= 6; i++) box(old, .1, 1.2, .1, s, .55, l * i / 6, 0, 0, 0, br); } br.position.copy(rail); br.lookAt(wall); scene.add(br);
  }
  { // the big waterfall, down the face of the cliff in two long drops and into the trees
    const x0 = -214, P = [], T = [], K = [], ix = [], n = 90; let i = 0, y0 = 0; const z = s => inland(x0, -1, s); const a = z(38), b = z(118);
    for (; i <= n; i++) { const q = i / n, zz = a + (b - a) * q, w = 2.1 + 2.8 * (1 - q) + sin(q * 21) * .5; for (const s of [-1, 0, 1]) { const x = x0 + s * w + sin(q * 7) * 1.4; let y = -99; for (const e of [-1.5, 0, 1.5]) y = max(y, height(x + e, zz - .6)); P.push(x, y + 1.1, zz + .9); T.push(s, y); K.push(q); } y0 = P[P.length - 2]; if (i < n) for (const o of [0, 1]) { const v = i * 3 + o; ix.push(v, v + 1, v + 3, v + 1, v + 4, v + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'attribute vec2 aT;varying vec2 vT;varying vec3 vW;void main(){vT=aT;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: GLSL + 'varying vec2 vT;varying vec3 vW;void main(){float f=fb(vec2(vT.x*2.6,vT.y*.16+uTime*1.5)),g=fb(vec2(vT.x*5.+4.,vT.y*.34+uTime*2.3));if(abs(vT.x)+(g-.5)*.7>.93)discard;vec3 c=mix(vec3(.66,.79,.84),vec3(1.,.995,.96),step(.47,f));c=mix(c,vec3(.83,.91,.93),step(.6,g));c*=mix(uAmb,vec3(1.),.45);gl_FragColor=vec4(fogged(c,vW),1.);}' })); m.frustumCulled = false; scene.add(m);
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vU;varying vec3 vW;void main(){vU=uv*2.-1.;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fragmentShader: GLSL + 'varying vec2 vU;varying vec3 vW;void main(){float n=fb(vU*vec2(2.2,1.8)+vec2(uTime*.1,-uTime*.22)),a=smoothstep(1.,.2,length(vU))*smoothstep(.34,.62,n);if(a<.02)discard;gl_FragColor=vec4(fogged(mix(uAmb,vec3(1.),.6),vW),a*.62);}' })); mist.position.set(x0, height(x0, z(50)) + 5, z(46) + 6); scene.add(mist);
  }
  { // an old stone bridge
    const x = -712, stone = lambert({ map: canvasTex(256, 128, (g, w, h) => { const r = rng(18); g.fillStyle = '#6f675c'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let i = -1; i < 9; i++) { g.fillStyle = `hsl(${32 + r() * 12},${9 + r() * 9}%,${52 + r() * 18}%)`; g.fillRect(i * 32 + (y % 2) * 16 + 2, y * 16 + 2, 29, 13); } }, .12, .12), side: THREE.DoubleSide }), W = half(x) * 2 + 16, sh = new THREE.Shape(); sh.moveTo(-W / 2, -2); sh.lineTo(-W / 2, 8); sh.quadraticCurveTo(0, 11, W / 2, 8); sh.lineTo(W / 2, -2); for (const c of [1, 0, -1]) { const m = c * W * .31, r = W * .137; sh.lineTo(m + r, -2); sh.lineTo(m + r, 1); sh.absarc(m, 1, r * .82 + r * .18, 0, PI, false); sh.lineTo(m - r, -2); } sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 5, bevelEnabled: false, curveSegments: 16 }); const m = new THREE.Mesh(g, stone); m.rotation.y = PI / 2; m.position.set(x - 2.5, 0, mid(x)); scene.add(m);
  }
}
function buildLure(scene, box, post, old, lambert) {
  const wall = lambert({ color: '#efe6d2' }), trim = lambert({ color: '#5d3a2c' }), dark = lambert({ color: '#3a3f48' });
  [[70, '#8f3a30'], [88, '#3e5f58'], [107, '#7a5a3a'], [-560, '#8f3a30'], [548, '#3e5f58']].forEach(([x, col], i) => { const side = i === 3 ? -1 : 1, z = inland(x, side, -3.5), g = new THREE.Group(), roof = lambert({ color: col, side: THREE.DoubleSide }); g.position.set(x, 0, z); g.rotation.y = side > 0 ? PI : 0;       // boathouses, open to the lake
    box(wall, .2, 3, 9, -3.4, 2.4, 0, 0, 0, 0, g); box(wall, .2, 3, 9, 3.4, 2.4, 0, 0, 0, 0, g); box(wall, 7, 3, .2, 0, 2.4, -4.4, 0, 0, 0, g); box(dark, 6.4, .1, 8.6, 0, .55, -.1, 0, 0, 0, g).scale.x = .22; box(trim, 7, .5, .25, 0, 3.7, 4.5, 0, 0, 0, g); for (const s of [-1, 1]) { box(roof, 4.6, .16, 10.4, s * 2.02, 4.85, 0, 0, 0, -s * .5, g); box(trim, .3, 4.4, .3, s * 3.4, 1.7, 4.5, 0, 0, 0, g); box(trim, .1, .1, 9.4, s * 3.4, 6.05, 0, 0, 0, 0, g); box(trim, .3, 4, .3, s * 3.4, -.6, 0, 0, 0, 0, g); }
    const tri = new THREE.Shape(); tri.moveTo(-3.5, 0); tri.lineTo(3.5, 0); tri.lineTo(0, 1.9); for (const q of [4.5, -4.4]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), lambert({ color: '#efe6d2', side: THREE.DoubleSide })); m.position.set(0, 3.9, q); g.add(m); } scene.add(g); });
  { // the dam at the foot of the lake: a low walk along the top, piers and gates
    const x = 776, W = half(x) * 2 + 40, g = new THREE.Group(), conc = lambert({ color: '#cbbfa8' }), shade = lambert({ color: '#8f8674' }); g.position.set(x, 0, mid(x)); scene.add(g);
    box(conc, 3, 7, W, 0, -.6, 0, 0, 0, 0, g); box(shade, 4, .5, W, 0, 3.1, 0, 0, 0, 0, g); for (let i = 0; i < 9; i++) { const z = (i - 4) * W / 9.5; box(conc, 4.4, 9, 2, -.4, .6, z, 0, 0, 0, g); box(shade, 5, .5, 2.7, -.4, 5.2, z, 0, 0, 0, g); } box(conc, 6, 6, 7, 0, 6, W * .3, 0, 0, 0, g); box(trim, 7, .7, 8, 0, 9.3, W * .3, 0, 0, 0, g);
  }
  for (const [dx, v, h] of [[0, 0, 2.3], [4, 3, 1.5], [-5, 1.5, 1.9], [9, -1, 1.2], [13, 4, 2.1], [-9, 4, 1.1]]) { const x = 246 + dx; post(x, mid(x) - (half(x) - 9 - v), h, .24); }      // drowned trees at Sunken Timber
}

// ---------- gulls ----------
// They wheel over water where fish are feeding, so you can find a spot by looking up.
export function buildGulls(scene, flocks = 6, per = 7) {
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.14, .5, .12, -.2, .5, .12, .1, 0, 0, .2, 1.15, 0, .22, 0, 0, -.14, -.5, .12, -.2, -.5, .12, .1, 0, 0, .2, -1.15, 0, .22, 0, -.05, -.42, .07, .02, 0, 0, 0, .46, -.07, .02, 0], 3)); wing.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 5, 6, 7, 5, 7, 8, 6, 9, 7, 10, 11, 12, 10, 12, 13]);
  const a = [], N = flocks * per; for (let i = 0; i < N; i++) a.push(i); const g = new THREE.InstancedBufferGeometry(); g.index = wing.index; g.setAttribute('position', wing.attributes.position); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(a), 1)); g.instanceCount = N;
  const at = Array.from({ length: flocks }, () => new THREE.Vector3(0, -500, 0));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uAt: { value: at } }, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime;uniform vec3 uAt[${flocks}];attribute float aI;varying vec3 vW;varying float vT;void main(){float f=floor(aI/${per}.),k=fract(sin(aI*12.98)*437.5),d=mod(aI,2.)*2.-1.;float a=uTime*(.22+k*.16)*d+aI*1.9,r=5.+k*13.;vec3 c=uAt[int(f+.5)]+vec3(cos(a)*r,11.+k*9.+sin(uTime*.4+aI)*1.5,sin(a)*r*.8);vec3 p=position;float fl=sin(uTime*(5.+k*2.)+aI)*smoothstep(-.2,.6,sin(uTime*.5+aI*2.));p.y+=abs(p.x)*fl*.55;p.xy=mat2(.92,-.38*d,.38*d,.92)*p.xy;
      vec3 fw=normalize(vec3(-sin(a),0.,cos(a)*.8)*d),rt=vec3(fw.z,0.,-fw.x);vW=c+(rt*p.x+vec3(0,1,0)*p.y-fw*p.z)*${PLACE === 'gorge' ? '.5' : '.95'};       // in the gorge they're swallows
      vT=abs(position.x);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: GLSL + `varying vec3 vW;varying float vT;void main(){vec3 c=${PLACE === 'gorge' ? 'mix(vec3(.24,.30,.42),vec3(.16,.18,.27),step(.5,vT))' : 'mix(vec3(1.,.97,.87),vec3(.52,.58,.66),step(.8,vT))'}*mix(uAmb,vec3(1.),.5);gl_FragColor=vec4(fogged(c,vW),1.);}` }));
  m.frustumCulled = false; scene.add(m); return at;
}

// ---------- the canoe ----------
// A small acoustic guitar. The neck runs up y and the sound hole faces z. strings[i].wobble is how hard each one is ringing, lowest first.
export function buildGuitar() {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  // half the outline, from the bottom up to the neck: lower bout, waist, upper bout
  const shape = k => { const s = new THREE.Shape(), X = .178 * k, c = (a, b, d, e, x, y) => s.bezierCurveTo(a * k, b * k, d * k, e * k, x * k, y * k); s.moveTo(0, -.2 * k); c(.1, -.2, .178, -.15, .178, -.06); c(.178, .02, .108, .035, .108, .09); c(.108, .135, .132, .15, .132, .2); c(.132, .255, .08, .275, 0, .275); c(-.08, .275, -.132, .255, -.132, .2); c(-.132, .15, -.108, .135, -.108, .09); c(-.108, .035, -.178, .02, -.178, -.06); c(-.178, -.15, -.1, -.2, 0, -.2); return s; };
  const face = canvasTex(512, 640, (c, w, h) => {                       // the top, painted: spruce, a ring round the hole and a guard
    wood('#dfae68', '#a8713a', '#f2d193', 31)(c, w, h); const X = x => w / 2 + x * w / .4, Y = y => h - (y + .21) * h / .5, R = r => r * w / .4; c.fillStyle = '#6a2c20'; c.beginPath(); c.moveTo(X(.045), Y(.085)); c.bezierCurveTo(X(.12), Y(.08), X(.125), Y(.0), X(.085), Y(-.035)); c.bezierCurveTo(X(.05), Y(-.02), X(.05), Y(.02), X(.045), Y(.085)); c.fill();
    for (const [r, t, col] of [[.067, .006, '#2f5b4d'], [.061, .004, '#f4eddc'], [.055, .004, '#6a2527']]) { c.strokeStyle = col; c.lineWidth = R(t); c.beginPath(); c.arc(X(0), Y(.1), R(r), 0, 7); c.stroke(); } c.fillStyle = '#21140e'; c.beginPath(); c.arc(X(0), Y(.1), R(.049), 0, 7); c.fill();
  }), side = toon({ map: canvasTex(64, 256, wood('#7c3f25', '#4a2012', '#a8623c', 33)) }), dark = toon({ color: '#3a2418' }), pale = toon({ color: '#f2e6c8' }), brass = toon({ color: '#d9b25c' });
  add(new THREE.ExtrudeGeometry(shape(1), { depth: .085, bevelEnabled: false, curveSegments: 14 }), side, 0, 0, -.088); add(new THREE.ExtrudeGeometry(shape(1.02), { depth: .006, bevelEnabled: false, curveSegments: 14 }), pale, 0, -.001, -.008);
  const top = new THREE.ShapeGeometry(shape(.985), 14), uv = top.attributes.uv, at = top.attributes.position; for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / .4 + .5, (at.getY(i) + .21) / .5); add(top, toon({ map: face }), 0, .001, .0005);
  const NUT = .62, SADDLE = -.085, fret = n => NUT - (NUT - SADDLE) * (1 - 2 ** (-n / 12));
  add(new THREE.BoxGeometry(.05, NUT - .155, .012), dark, 0, (NUT + .155) / 2, .007); add(new THREE.BoxGeometry(.046, NUT - .26, .022), side, 0, (NUT + .26) / 2, -.01);
  for (let n = 1; n <= 15; n++) add(new THREE.BoxGeometry(.05, .0028, .003), brass, 0, fret(n), .0138); for (const n of [3, 5, 7, 9, 12]) for (const x of n === 12 ? [-.012, .012] : [0]) add(new THREE.CircleGeometry(.0052, 10), pale, x, (fret(n) + fret(n - 1)) / 2, .0135);
  add(new THREE.BoxGeometry(.05, .006, .016), pale, 0, NUT, .008); add(new THREE.BoxGeometry(.13, .026, .009), dark, 0, SADDLE, .005); add(new THREE.BoxGeometry(.075, .004, .014), pale, 0, SADDLE, .009);
  const head = new THREE.Group(); head.position.set(0, NUT, 0); head.rotation.x = -.22; g.add(head); const slab = new THREE.Mesh(new THREE.BoxGeometry(.07, .15, .018), side); slab.position.set(0, .078, -.004); head.add(slab); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const peg = new THREE.Mesh(new THREE.SphereGeometry(.01, 8, 6).scale(1.3, .8, .7), pale), post = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .012, 6).rotateX(PI / 2), brass); peg.position.set(s * .046, .035 + i * .042, -.004); post.position.set(s * .02, .035 + i * .042, .009); head.add(peg, post); }
  // each string bends in the middle as it rings, so it's a thin strip with a row of points to move
  g.strings = [0, 1, 2, 3, 4, 5].map(i => { const w = .0026 - i * .00024, geo = new THREE.PlaneGeometry(w, NUT - SADDLE, 1, 12), m = add(geo, toon({ color: i < 3 ? '#c99a4e' : '#efe9da' }), (i - 2.5) * .0076, (NUT + SADDLE) / 2, .0175); m.frustumCulled = false; m.rest = geo.attributes.position.array.slice(); m.wobble = 0; return m; });
  g.ring = dt => { for (const [i, m] of g.strings.entries()) { if (!m.wobble && !m.moved) continue; m.wobble = m.wobble < .02 ? 0 : m.wobble * Math.exp(-dt * 2.2); m.phase = (m.phase || 0) + dt * (70 + i * 9); const p = m.geometry.attributes.position, k = m.wobble * .0052 * sin(m.phase); for (let j = 0; j < p.count; j++) p.array[j * 3] = m.rest[j * 3] + k * sin((j >> 1) / 12 * PI); p.needsUpdate = true; m.moved = !!m.wobble; } };
  return g;
}
export function buildCanoe() {
  const boat = new THREE.Group(), L = 2.6, beam = t => .506 * (1 - abs(t) ** 2.3) ** .8, sheer = t => .30 + .24 * abs(t) ** 3.4, keel = t => -.13 + .2 * abs(t) ** 6;
  const hull = (inset, uvx) => { const p = [], uv = [], ix = [], A = 48, B = 18; for (let i = 0; i <= A; i++) { const t = i / A * 2 - 1, b = max(0, beam(t) - inset), s = sheer(t), k = keel(t) + inset; for (let j = 0; j <= B; j++) { const a = j / B * PI, c = cos(a); p.push(Math.sign(c) * abs(c) ** .55 * b, s - (s - k) * sin(a) ** .62, t * (L - inset)); uv.push(j / B * uvx, i / A * 6); } } for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const q = i * (B + 1) + j; ix.push(q, q + 1, q + B + 1, q + 1, q + B + 2, q + B + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const cedar = canvasTex(1024, 256, (g, w, h) => { wood('#a9713f', '#5a3417', '#d6a063', 17, 22)(g, w, h); const rib = g.createLinearGradient(0, 40, 0, 110); rib.addColorStop(0, 'rgba(50,26,10,.65)'); rib.addColorStop(.12, '#b98250'); rib.addColorStop(.8, '#a66d3c'); rib.addColorStop(1, 'rgba(50,26,10,.75)'); g.fillStyle = rib; g.fillRect(0, 40, w, 70); const r = rng(4); for (let i = 0; i < 14; i++) { g.globalAlpha = .3; g.strokeStyle = r() < .5 ? '#5a3417' : '#e0b078'; g.beginPath(); const y = 44 + r() * 62, x = r() * w; g.moveTo(x, y); g.lineTo(x + 60 + r() * 220, y); g.stroke(); } g.globalAlpha = .8; g.fillStyle = '#7d5a2f'; for (let i = 0; i < 22; i++) for (const y of [58, 92]) { g.beginPath(); g.arc((i + .5) * w / 22, y, 2.6, 0, 7); g.fill(); } g.globalAlpha = 1; });
  const inside = toon({ map: cedar, side: THREE.DoubleSide, shininess: 8, specular: '#1c140c' }), out = toon({ color: '#6a2527', side: THREE.DoubleSide, shininess: 10, specular: '#1c1416' }), ash = toon({ map: canvasTex(64, 256, wood('#c39a62', '#77502a', '#e6c792', 5), 1, 2), shininess: 8, specular: '#1c140c' }), dark = lambert({ color: '#3c2a1e' });
  boat.add(new THREE.Mesh(hull(0, 1), out), new THREE.Mesh(hull(.018, 1), inside));
  for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 22; i++) { const t = i / 22 * 2 - 1; pts.push([s * beam(t), sheer(t) + .008, t * L]); } boat.add(new THREE.Mesh(tube(pts, .02, 70, 8), ash)); }
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); const n = 10; sh.moveTo(0, 0); for (let i = 0; i <= n; i++) { const t = 1 - i / n * .2; sh.lineTo(beam(t), (1 - t) * L); } for (let i = n; i >= 0; i--) { const t = 1 - i / n * .2; sh.lineTo(-beam(t), (1 - t) * L); } const g = new THREE.ShapeGeometry(sh), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = 1 - y / L; p.setXYZ(i, p.getX(i), sheer(t) + .012, s * t * L); } g.computeVertexNormals(); const m = ash.clone(); m.gradientMap = ash.gradientMap; m.side = THREE.DoubleSide; boat.add(new THREE.Mesh(g, m)); }
  const bar = (z, w, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(beam(z / L) * 2, .025, w), ash); o.position.set(0, y, z); boat.add(o); }; bar(-.15, .07, .27); bar(-1.5, .24, .2); bar(1.45, .24, .2);
  // the tackle box and a thermos, stowed forward: slate body, cream lid with smoky ends, clear trays behind the door, green latches and a wooden one
  const tb = new THREE.Group(), box = (w, h, d, x, y, z, color, turn = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon({ color, shininess: 24 })); m.position.set(x, y, z); m.rotation.z = turn; tb.add(m); };
  const arch = (pts, color) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => sh[i ? 'lineTo' : 'moveTo'](x, y)); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .23, bevelEnabled: false }).translate(0, .1, -.115), toon({ color, shininess: 40 })); tb.add(m); };
  box(.43, .18, .22, 0, 0, 0, '#33505a'); box(.29, .115, .012, 0, -.018, .108, '#4d4340'); for (let i = 0; i < 3; i++) box(.262, .024, .012, 0, .018 - i * .036, .113, '#dfe9ea'); box(.46, .022, .246, 0, .096, 0, '#f7f2e4');
  arch([[-.145, 0], [.145, 0], [.13, .075], [-.13, .075]], '#efe8d4'); for (const d of [-1, 1]) arch([[d * .145, 0], [d * .222, 0], [d * .206, .038], [d * .17, .066], [d * .13, .075]], '#77655a');
  for (const x of [-.1, .1]) { box(.055, .062, .012, x, .092, .126, '#1f5a48'); box(.034, .02, .014, x, .076, .128, '#2f7d66'); } box(.032, .018, .012, .0, .064, .116, '#c08248', .12);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(.062, .011, 6, 14, PI), toon({ color: '#1f5a48' })); hd.position.y = .168; tb.add(hd); tb.position.set(-.06, .0, -.78); tb.rotation.y = .14; boat.add(tb);
  const th = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .25, 14), toon({ color: '#7a2f30', shininess: 70 })); th.position.set(.22, .04, -.8); const cap = new THREE.Mesh(new THREE.CylinderGeometry(.036, .043, .06, 14), toon({ color: '#d8d2c0' })); cap.position.y = .155; th.add(cap); boat.add(th);
  const paddle = new THREE.Group(); paddle.add(new THREE.Mesh(new THREE.CylinderGeometry(.015, .016, 1.05, 8).translate(0, -.5, 0), ash)); { const s = new THREE.Shape(); s.moveTo(-.016, 0); s.bezierCurveTo(-.03, -.08, -.085, -.14, -.085, -.3); s.bezierCurveTo(-.085, -.46, -.05, -.5, 0, -.5); s.bezierCurveTo(.05, -.5, .085, -.46, .085, -.3); s.bezierCurveTo(.085, -.14, .03, -.08, .016, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelSize: .006, bevelThickness: .005, bevelSegments: 2 }); g.translate(0, -1, -.006); const m = toon({ map: canvasTex(64, 128, wood('#b98750', '#6b4522', '#e3bd85', 25), 5, 2), shininess: 8, specular: '#1c140c' }); paddle.add(new THREE.Mesh(g, m)); const grip = new THREE.Mesh(new THREE.CapsuleGeometry(.021, .07, 4, 8).rotateZ(PI / 2), ash); paddle.add(grip); }
  boat.add(paddle); boat.paddle = paddle;
  // How far a paddle at p, pointing along d with its blade turned along e, would have to rise to clear the rim, the seats and what's stowed. 0 when it's free.
  boat.blocks = (p, d, e) => {
    let up = 0; for (let i = 0; i <= 30; i++) for (const k of [-1, 0, 1]) {
      const l = i * .05, q = k * (l > 1 ? .092 : .018), z = p.z + d.z * l + e.z * q, t = z / L; if (abs(t) >= 1) continue;
      const x = abs(p.x + d.x * l + e.x * q), b = beam(t); if (x < b + .04) up = max(up, (x > b - .07 || abs(t) > .78 ? sheer(t) + .045 : .31) - p.y - d.y * l - e.y * q);
    } return up;
  };
  return boat;
}
