// The galaxy's song, played live so it can grow with your energy: drums, bass and pads to
// begin with, then a twinkling arpeggio, then a lead. Pickups play notes from whichever
// chord is sounding, and the whole band goes muffled while you're in the air.
let ac, master, band, filter, fx, noise, windG, carveG, humG, timer = 0, on = false, paused = false, level = 0, stepN = 0, at = 0;
let muted = false; try { muted = localStorage.getItem('cs-mute') === '1'; } catch { /* private window */ }
const BPM = 104, S16 = 60 / BPM / 4, hz = n => 440 * 2 ** ((n - 69) / 12);
// eight bars in D: Gmaj7, A6, F#m7, Bm7, Gmaj7, A6, Dmaj9, Dmaj9
const CH = [[43, 59, 62, 66, 69], [45, 57, 61, 64, 66], [42, 57, 61, 64, 69], [47, 59, 62, 66, 69], [43, 59, 62, 66, 71], [45, 57, 61, 64, 69], [38, 57, 61, 64, 66], [38, 57, 62, 66, 69]];
const BASS = [0, -1, -1, 0, -1, -1, 12, -1, 0, -1, 7, -1, -1, 12, -1, 7];
const LEAD = [[0, 78, 3], [3, 76, 3], [6, 74, 4], [12, 69, 4], [16, 73, 3], [19, 74, 3], [22, 76, 6], [32, 73, 3], [35, 71, 3], [38, 69, 6], [46, 71, 2], [48, 74, 8], [58, 76, 3], [61, 78, 3], [64, 81, 4], [68, 78, 4], [72, 74, 6], [80, 76, 3], [83, 73, 3], [86, 69, 6], [96, 74, 12], [112, 69, 3], [115, 71, 3], [118, 74, 8]];
const leadAt = new Map(LEAD.map(n => [n[0], n]));

function tone(type, f, t, len, vol, out, { a = 0.005, to, cut } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  let n = o; if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); n = l; }
  n.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03);
}
function hit(t, len, vol, type, f, out = band) { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(l).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + 0.02); }
function hum(type, f, q) { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(master); s.start(); return g; }
function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp);
  filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 16000; filter.connect(master);
  band = ac.createGain(); band.gain.value = 0.75; band.connect(filter);
  fx = ac.createGain(); fx.connect(master);
  const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(); dl.delayTime.value = S16 * 3; fb.gain.value = 0.34; wet.gain.value = 0.26; band.connect(dl); fx.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(filter);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  windG = hum('bandpass', 700, 0.6); carveG = hum('bandpass', 2600, 0.8); humG = hum('lowpass', 95, 1);
}
function sixteenth(n, t) {
  const i = n % 16, bar = (n >> 4) % 8, c = CH[bar], sw = i % 2 ? S16 * 0.14 : 0; t += sw;
  if (i === 0 || i === 7 || i === 10) tone('sine', 135, t, 0.24, i ? 0.5 : 0.7, band, { to: 42 });
  if (i === 4 || i === 12) { hit(t, 0.17, 0.26, 'highpass', 1500); tone('triangle', 210, t, 0.1, 0.18, band, { to: 140 }); }
  if (i % 2 === 0 || level > 1) hit(t, i % 4 === 2 ? 0.09 : 0.035, i % 2 ? 0.035 : 0.075, 'highpass', 8000);
  const b = BASS[i]; if (b >= 0) tone('sawtooth', hz(c[0] + b), t, 0.26, 0.24, band, { cut: 480 });
  if (i === 0) for (const p of c.slice(1)) for (const k of [-4, 4]) tone('sawtooth', hz(p) * 2 ** (k / 1200), t, S16 * 17, 0.028, band, { a: 0.35, cut: 1300 });
  if (level > 0) { const p = c[1 + [0, 2, 1, 3, 2, 1, 3, 0][(n + (n >> 3)) % 8]] + (i % 8 < 5 ? 12 : 24); tone('triangle', hz(p), t, 0.24, 0.085, band); }
  if (level > 1) { const l = leadAt.get(n % 128); if (l) { tone('square', hz(l[1]), t, S16 * l[2] * 1.15, 0.05, band, { a: 0.015, cut: 2600 }); tone('sine', hz(l[1]), t, S16 * l[2] * 1.2, 0.09, band, { a: 0.015 }); } }
  if (level > 2 && i % 4 === 2) tone('sine', hz(c[4] + 24), t, 0.3, 0.05, band);
}
function tick() { if (!on || paused || ac.state !== 'running') return; if (at < ac.currentTime - 0.1) at = ac.currentTime + 0.05; while (at < ac.currentTime + 0.14) { sixteenth(stepN++, at); at += S16; } }
const ok = () => ac && ac.state === 'running';
const bell = (p, t, v, len = 0.5) => { tone('sine', hz(p), t, len, v, fx); tone('sine', hz(p) * 3.01, t, len * 0.35, v * 0.22, fx); };

export const music = {
  get muted() { return muted; },
  unlock() { if (!ac) build(); if (ac.state !== 'running') ac.resume(); },
  play() { if (on) return; on = true; stepN = 0; at = ac.currentTime + 0.1; timer = timer || setInterval(tick, 25); },
  mute() { muted = !muted; try { localStorage.setItem('cs-mute', muted ? '1' : '0'); } catch { /* private window */ } if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ac.currentTime, 0.03); return muted; },
  pause(p) { paused = p; if (ac && !p) at = ac.currentTime + 0.05; },
  sleep(s) { if (ac) s ? ac.suspend() : ac.resume(); },
  level(n) { level = n; },
  calm() { if (filter) filter.frequency.setTargetAtTime(16000, ac.currentTime, 0.2); },
  air(a) { if (filter) filter.frequency.setTargetAtTime(a ? 750 : 16000, ac.currentTime, a ? 0.06 : 0.12); },
  wind(v, carve, near) { if (!ac) return; const t = ac.currentTime; windG.gain.setTargetAtTime(v * 0.05, t, 0.15); carveG.gain.setTargetAtTime(v * carve * 0.09, t, 0.06); humG.gain.setTargetAtTime(near * 0.9, t, 0.2); },
  // a pickup climbs the chord that is playing, higher as the chain grows
  collect(chain, big) { if (!ok()) return; const c = CH[((stepN >> 4) % 8)], i = (chain - 1) % 12, p = c[1 + i % 4] + 12 + 12 * Math.floor(i / 4 % 2); bell(p, ac.currentTime, 0.13); if (big) bell(p + 12, ac.currentTime + S16, 0.1); },
  sfx(k, x) {
    if (!ok()) return; const t = ac.currentTime, c = CH[(stepN >> 4) % 8];
    if (k === 'planet') { tone('sine', 180 - x * 35, t, 0.3, 0.45, fx, { to: 60 }); c.slice(1).forEach((p, i) => bell(p + 12, t + i * 0.05, 0.11, 0.8)); }
    else if (k === 'grow') c.slice(1).forEach((p, i) => tone('triangle', hz(p + 12), t + i * 0.07, 0.4, 0.13, fx));
    else if (k === 'quest') [74, 78, 81, 86].forEach((p, i) => bell(p, t + i * 0.09, 0.15, 0.9));
    else if (k === 'bump') { tone('sine', 150, t, 0.28, 0.6, fx, { to: 45 }); hit(t, 0.12, 0.3, 'lowpass', 900, fx); tone('triangle', 420, t + 0.05, 0.3, 0.14, fx, { to: 190 }); }
    else if (k === 'gulp') { tone('sine', 420, t, 0.8, 0.45, fx, { to: 40 }); tone('sine', 70, t + 0.95, 0.25, 0.4, fx, { to: 380 }); }
    else if (k === 'charge') { hit(t, 1.1, 0.12 + 0.2 * x, 'bandpass', 900, fx); tone('sawtooth', 110, t, 1, 0.05 + 0.06 * x, fx, { a: 0.02, to: 420 + 300 * x, cut: 1400 }); c.slice(1).forEach((p, i) => tone('triangle', hz(p + 12), t + i * 0.05, 0.35, 0.12, fx)); }
    else if (k === 'jump') tone('triangle', 260, t, 0.3, 0.16, fx, { to: 700 });
    else if (k === 'land') { tone('sine', 120, t, 0.18, 0.4, fx, { to: 50 }); hit(t, 0.2, 0.14, 'bandpass', 1800, fx); }
    else if (k === 'ready') [69, 74, 78, 81].forEach((p, i) => tone('triangle', hz(p), t + i * 0.12, 0.6, 0.13, fx));
    else if (k === 'warp') { tone('sawtooth', 80, t, x * 0.8, 0.13, fx, { a: 0.3, to: 640, cut: 1500 }); hit(t, x, 0.3, 'bandpass', 1100, fx); tone('sine', 90, t, 0.6, 0.6, fx, { to: 35 }); }
    else if (k === 'arrive') [62, 66, 69, 74, 78, 81, 86, 90].forEach((p, i) => bell(p, t + i * 0.08, 0.15, 1.8));
    else if (k === 'drift') [78, 74, 69].forEach((p, i) => bell(p, t + i * 0.2, 0.12, 1));
  }
};
