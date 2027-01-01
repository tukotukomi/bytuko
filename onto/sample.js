// The demo scene: a drawn room, with the outlines already known.
export function sample() {
  const W = 1600, H = 900, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grad = (x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
  const fill = (p, f) => { g.beginPath(); p.forEach(q => g.lineTo(...q)); g.closePath(); g.fillStyle = f; g.fill(); };
  const turn = (cx, prof) => [...prof.map(([r, y]) => [cx + r, y]), ...[...prof].reverse().map(([r, y]) => [cx - r, y])];
  const curve = (a, n = 26) => Array.from({ length: n }, (_, i) => { // smooth profile through a few radii
    const t = i / (n - 1) * (a.length - 1), k = Math.min(a.length - 2, t | 0), f = (1 - Math.cos((t - k) * Math.PI)) / 2;
    return [a[k][0] + (a[k + 1][0] - a[k][0]) * f, a[k][1] + (a[k + 1][1] - a[k][1]) * (t - k)];
  });
  g.fillStyle = grad(0, 0, W, 0, '#8d877f', '#b9b2a8', '#857f78'); g.fillRect(0, 0, W, H);
  g.fillStyle = grad(0, 780, 0, 900, '#4d4036', '#6a584a'); g.fillRect(0, 790, W, 110);
  const picture = [[300, 96], [668, 118], [668, 424], [300, 440]];
  const cabinet = [[170, 560], [1430, 560], [1430, 832], [170, 832]];
  const shade = [[1108, 190], [1290, 190], [1352, 356], [1046, 356]];
  const vase = turn(880, curve([[34, 262], [26, 300], [96, 400], [84, 480], [48, 548]]));
  const pot = [[420, 462], [560, 462], [540, 548], [440, 548]];
  const books = [[610, 500], [764, 500], [764, 548], [610, 548]];
  g.filter = 'blur(22px)'; for (const p of [picture, vase, shade]) fill(p.map(([x, y]) => [x + 22, y + 26]), '#0005'); g.filter = 'none';
  fill(picture, '#2b2622'); fill([[318, 115], [650, 135], [650, 407], [318, 421]], '#e9e3d6');
  fill([[372, 168], [596, 180], [596, 362], [372, 371]], grad(372, 168, 596, 371, '#40616b', '#c98a5b', '#3a2f3a'));
  fill([[160, 548], [1440, 548], [1440, 574], [160, 574]], '#c39a6c'); fill([[170, 574], [1430, 574], [1430, 832], [170, 832]], grad(170, 0, 1430, 0, '#8d6742', '#ab8156', '#7f5c3b'));
  g.strokeStyle = '#4b3421'; g.lineWidth = 5; for (const x of [590, 1010]) { g.beginPath(); g.moveTo(x, 574); g.lineTo(x, 832); g.stroke(); }
  fill([[1188, 356], [1210, 356], [1210, 530], [1188, 530]], '#39342f'); fill([[1130, 530], [1268, 530], [1280, 548], [1118, 548]], '#39342f');
  fill(shade, grad(1046, 0, 1352, 0, '#c9bfae', '#f2eadb', '#b7ad9d'));
  fill(vase, grad(790, 0, 980, 0, '#6e7f86', '#d5dee0', '#56666d'));
  fill(pot, grad(420, 0, 560, 0, '#8b4a32', '#c97452', '#7a3f2a'));
  for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i - 5) * .27, l = 118 + (i * 37 % 46); g.save(); g.translate(490, 466); g.rotate(a); g.fillStyle = ['#3f6b45', '#5b8a55', '#2f5538'][i % 3]; g.beginPath(); g.ellipse(l / 2, 0, l / 2, 15, 0, 0, 7); g.fill(); g.restore(); }
  fill(books, '#31475e'); fill([[622, 516], [770, 516], [770, 532], [622, 532]], '#d8cfbd'); fill([[604, 484], [742, 484], [742, 500], [604, 500]], '#a53f35');
  const door = (a, b) => [[a + 10, 586], [b - 10, 586], [b - 10, 822], [a + 10, 822]];
  const list = [[vase, 'free'], [picture, 'quad'], [shade, 'quad'], [door(170, 590), 'quad'], [door(590, 1010), 'quad'], [door(1010, 1430), 'quad'], [pot, 'quad'], [[[604, 484], [770, 484], [770, 548], [604, 548]], 'quad']];
  return { canvas: c, found: list.map(([p, kind]) => ({ kind, poly: p.map(([x, y]) => [x / H, y / H]) })) };
}
