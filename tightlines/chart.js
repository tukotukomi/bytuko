// The chart: buff land, green shallows, white deep water, magenta compass. Drawn from river.js, so it's always right.
import { mid, half, shore, height, shoalAt, channel, route, SHOALS, TRESTLE, FT, rng } from './river.js';
export const CX = 800, CZ = 212;                                            // half the width and height the chart covers, in metres
const { sin, cos, abs, PI, round } = Math;
export const place = (x, z) => [(x / CX + 1) * 50, (z / CZ + 1) * 50];      // percent across and down
export function drawChart(c) {
  const W = c.width = 2400, H = c.height = round(W * CZ / CX), g = c.getContext('2d'), S = W / CX / 2, X = x => (x + CX) * S, Z = z => (z + CZ) * S;
  const w = W / 2, h = round(H / 2), im = g.createImageData(w, h), d = im.data, sd = new Float32Array(w * h), rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const land = rgb('#ddcfa6'), wood = rgb('#b9b792'), shoal = rgb('#a9cbc3'), shelf = rgb('#cfe0d8'), deep = rgb('#f6f2e8'), ink = rgb('#3a3a34'), line = rgb('#8fb0aa');
  const dep = new Float32Array(w * h);
  for (let j = 0, n = 0; j < h; j++) for (let i = 0; i < w; i++, n++) { const x = (i / w * 2 - 1) * CX, z = (j / h * 2 - 1) * CZ; sd[n] = shore(x, z); dep[n] = sd[n] < 0 ? -height(x, z, sd[n]) : 0; }
  for (let j = 0, n = 0; j < h; j++) for (let i = 0; i < w; i++, n++) {
    const s = sd[n], o = i ? n - 1 : n, u = j ? n - w : n; let q = s > 0 ? (s < 13 ? wood : land) : dep[n] < 1.3 ? shoal : dep[n] < 2.7 ? shelf : deep;
    if (s > 0 !== sd[o] > 0 || s > 0 !== sd[u] > 0) q = ink; else if (s < 0 && [1.3, 2.7, 4.4].some(k => dep[n] > k !== dep[o] > k || dep[n] > k !== dep[u] > k)) q = line;
    const m = n * 4; d[m] = q[0]; d[m + 1] = q[1]; d[m + 2] = q[2]; d[m + 3] = 255;
  }
  const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, W, H);
  // soundings, in feet
  const r = rng(3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#55564e'; g.font = '600 17px "Libre Franklin", Arial, sans-serif';
  for (let x = -790; x < 800; x += 24) for (let v = -60; v <= 60; v += 16) { const a = x + r() * 7, z = mid(a) + v + r() * 5; if (shore(a, z) < -5) g.fillText(round(-height(a, z) * FT), X(a), Z(z)); }
  // channel, shoals, trestle
  g.strokeStyle = '#6a6a60'; g.lineWidth = 2; g.setLineDash([12, 9]); g.beginPath(); for (let x = -795; x < 800; x += 6) { const z = mid(x) + route(x); g[x === -795 ? 'moveTo' : 'lineTo'](X(x), Z(z)); } g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#3a3a34'; g.lineWidth = 2; for (const s of SHOALS) for (let i = 0; i < 44; i++) { const x = s.x + (r() + r() - 1) * s.w, z = mid(x) + (r() * 2 - 1) * half(x) * .9; if (shore(x, z) > -2 || abs(z - mid(x) - channel(x)) < 6) continue; g.beginPath(); g.moveTo(X(x) - 6, Z(z)); g.lineTo(X(x) + 6, Z(z)); g.moveTo(X(x), Z(z) - 6); g.lineTo(X(x), Z(z) + 6); g.stroke(); }
  { const x = X(TRESTLE), a = Z(mid(TRESTLE) - 94), b = Z(mid(TRESTLE) + 94); g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); for (let y = 6; y < H; y += 13) { g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.stroke(); } g.lineWidth = 9; g.beginPath(); g.moveTo(x, a + 90); g.lineTo(x, b - 90); g.stroke(); }
  // names
  const word = (s, x, z, size, gap, turn = 0, font = '500', col = '#2f302b') => { g.save(); g.translate(X(x), Z(z)); g.rotate(turn); g.font = `${font} ${size}px "Libre Franklin", Arial, sans-serif`; g.fillStyle = col; let tw = 0; const ws = [...s].map(c => { const q = g.measureText(c).width + gap; tw += q; return q; }); let p = -tw / 2; [...s].forEach((c, i) => { g.fillText(c, p + ws[i] / 2, 0); p += ws[i]; }); g.restore(); };
  const curve = (s, x0, x1, off, size) => { g.font = `500 ${size}px "Libre Franklin", Arial, sans-serif`; g.fillStyle = '#2f302b'; [...s].forEach((c, i) => { const x = x0 + (x1 - x0) * i / (s.length - 1), a = Math.atan((mid(x + 3) - mid(x - 3)) / 6); g.save(); g.translate(X(x), Z(mid(x) + off)); g.rotate(a); g.fillText(c, 0, 0); g.restore(); }); };
  curve('BROAD RIVER', 420, 700, 78, 40); curve('BROAD RIVER', -760, -560, -84, 34);
  word('Heron Island', -332, mid(-332) + 5, 21, 1, .1); word('Cane Island', 290, mid(290) - 4, 18, 1, -.1); word('The Slough', 180, mid(180) - 186, 23, 1); word('Trestle', TRESTLE + 36, mid(TRESTLE) - 96, 21, 1); word('Landing', 34, mid(4) + 74, 21, 1); word('Lily Shoals', -520, mid(-520) + 68, 21, 1); word('Long Ledge', 470, mid(512) - 84, 21, 1); word('Bluff', -650, mid(-650) + 74, 21, 1);
  // compass: downstream is to the right, and the Broad runs southeast
  const rose = (cx, cy, R, north) => { g.save(); g.translate(cx, cy); g.rotate(north); g.strokeStyle = g.fillStyle = '#8e4a72'; g.globalAlpha = .85; for (const [q, l] of [[R, 2.4], [R * .8, 1.6], [R * .52, 1.4]]) { g.lineWidth = l; g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); } for (let i = 0; i < 120; i++) { const a = i / 120 * PI * 2, l = i % 10 ? i % 5 ? .94 : .9 : .85; g.lineWidth = i % 10 ? 1 : 2.4; g.beginPath(); g.moveTo(cos(a) * R, sin(a) * R); g.lineTo(cos(a) * R * l, sin(a) * R * l); g.stroke(); } for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * PI / 4); const L = i % 2 ? R * .44 : R * .76; g.beginPath(); g.moveTo(0, -L); g.lineTo(R * .085, -R * .1); g.lineTo(0, 0); g.closePath(); g.fill(); g.beginPath(); g.moveTo(0, -L); g.lineTo(-R * .085, -R * .1); g.lineTo(0, 0); g.closePath(); g.stroke(); g.restore(); } g.font = '600 25px "Libre Franklin", Arial'; g.fillText('N', 0, -R - 19); g.restore(); };
  rose(X(-90), Z(-128), 84, -PI / 4);
  // title block
  const tx = X(170), ty = Z(150); g.fillStyle = '#2f302b'; g.font = '500 17px "Libre Franklin", Arial'; g.fillText('SOUTH CAROLINA', tx, ty - 44); g.font = '600 42px "Libre Franklin", Arial'; g.fillText('THE BROAD RIVER', tx, ty - 6); g.font = '500 17px "Libre Franklin", Arial'; g.fillText('SOUNDINGS IN FEET', tx, ty + 32); g.fillStyle = '#8e4a72'; g.fillText('Imagined for a game. Not for navigation.', tx, ty + 60);
  { const x = X(-560), y = Z(188), L = 100 * S; g.strokeStyle = g.fillStyle = '#2f302b'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.strokeRect(x + i * L / 2, y, L / 2, 8); if (i % 2) g.fillRect(x + i * L / 2, y, L / 2, 8); } g.font = '500 15px "Libre Franklin", Arial'; ['0', '', '330', '', '660 ft'].forEach((s, i) => g.fillText(s, x + i * L / 2, y - 13)); }
  g.strokeStyle = '#3a3a34'; g.lineWidth = 3; g.strokeRect(9, 9, W - 18, H - 18); g.lineWidth = 1.5; g.strokeRect(20, 20, W - 40, H - 40); for (let i = 0; i < 100; i++) if (i % 2) { g.fillStyle = '#3a3a34'; const a = 9 + i * (W - 18) / 100; g.fillRect(a, 9, (W - 18) / 100, 11); g.fillRect(a, H - 20, (W - 18) / 100, 11); }
}
