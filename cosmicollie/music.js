// Each galaxy's song, played live so it can grow with your energy: drums, bass and pads to
// begin with, then a twinkling arpeggio, then a lead. Pickups play notes from whichever
// chord is sounding, and the whole band goes muffled while you're in the air.
let coming = null, amps = [], delay = null;      // coming: the song that takes over on the next beat
let ac, master, band, filter, fx, noise, windG, carveG, humG, grindG, amp, solo, timer = 0, on = false, paused = false, level = 0, stepN = 0, at = 0;
let muted = false; try { muted = localStorage.getItem('cs-mute') === '1'; } catch { /* private window */ }
const hz = n => 440 * 2 ** ((n - 69) / 12);
// eight bars in D: Gmaj7, A6, F#m7, Bm7, Gmaj7, A6, Dmaj9, Dmaj9
const CH1 = [[43, 59, 62, 66, 69], [45, 57, 61, 64, 66], [42, 57, 61, 64, 69], [47, 59, 62, 66, 69], [43, 59, 62, 66, 71], [45, 57, 61, 64, 69], [38, 57, 61, 64, 66], [38, 57, 62, 66, 69]];
const BASS1 = [0, -1, -1, 0, -1, -1, 12, -1, 0, -1, 7, -1, -1, 12, -1, 7];
const LEAD1 = [[0, 78, 3], [3, 76, 3], [6, 74, 4], [12, 69, 4], [16, 73, 3], [19, 74, 3], [22, 76, 6], [32, 73, 3], [35, 71, 3], [38, 69, 6], [46, 71, 2], [48, 74, 8], [58, 76, 3], [61, 78, 3], [64, 81, 4], [68, 78, 4], [72, 74, 6], [80, 76, 3], [83, 73, 3], [86, 69, 6], [96, 74, 12], [112, 69, 3], [115, 71, 3], [118, 74, 8]];
// The reef's song, slower and swaying, eight bars in F: Bbmaj7, Am7, Gm9, C9, Bbmaj9, C6, Fmaj9, F6
const CH2 = [[46, 62, 65, 69, 72], [45, 60, 64, 67, 72], [43, 58, 62, 65, 69], [36, 58, 62, 64, 67], [46, 62, 65, 69, 74], [36, 60, 64, 67, 69], [41, 60, 64, 67, 69], [41, 57, 60, 62, 69]];
const BASS2 = [0, -1, -1, 0, -1, -1, 7, -1, -1, -1, 12, -1, 7, -1, -1, 5];
const LEAD2 = [[0, 81, 3], [3, 79, 3], [6, 77, 4], [10, 74, 6], [16, 76, 3], [19, 79, 3], [22, 76, 9], [32, 74, 3], [35, 77, 3], [38, 81, 4], [42, 82, 5], [48, 79, 6], [54, 76, 4], [58, 74, 5], [64, 74, 3], [67, 77, 3], [70, 82, 6], [76, 81, 4], [80, 79, 3], [83, 81, 3], [86, 84, 9], [96, 81, 8], [104, 79, 4], [108, 76, 4], [112, 77, 12]];
// Io's song: tom-toms and a rolling bass under a brave tune, eight bars in D minor: Dm, Bbmaj7, C6, Am7, Dm7, Gm9, Bbmaj7, C7
const CH3 = [[38, 57, 60, 65, 69], [46, 57, 62, 65, 69], [36, 55, 60, 64, 69], [45, 55, 60, 64, 67], [38, 57, 60, 65, 72], [43, 58, 62, 65, 69], [46, 58, 62, 65, 69], [36, 58, 60, 64, 67]];
const BASS3 = [0, -1, 0, 12, -1, 0, -1, 7, 0, -1, 0, 12, -1, 7, 10, -1];
const LEAD3 = [[0, 74, 2], [2, 77, 2], [4, 81, 6], [10, 79, 2], [12, 77, 4], [16, 79, 2], [18, 77, 2], [20, 74, 8], [30, 72, 2], [32, 76, 3], [35, 79, 3], [38, 84, 6], [44, 81, 4], [48, 79, 3], [51, 76, 3], [54, 72, 8], [64, 81, 2], [66, 84, 2], [68, 86, 6], [74, 84, 2], [76, 81, 4], [80, 82, 3], [83, 79, 3], [86, 74, 6], [92, 77, 4], [96, 77, 2], [98, 79, 2], [100, 81, 6], [106, 82, 2], [108, 81, 4], [112, 79, 6], [118, 76, 4], [122, 72, 2], [124, 74, 4]];
// The ice's song: bright bells over a half-time beat, eight bars in G: Em9, Cmaj7, G6, Dadd9, Am9, Em7, Cmaj9, Dsus4 to D
const CH4 = [[40, 59, 62, 66, 67], [36, 59, 64, 67, 71], [43, 59, 62, 64, 71], [38, 57, 62, 64, 69], [45, 60, 64, 67, 71], [40, 59, 62, 67, 71], [36, 59, 62, 64, 67], [38, 57, 62, 66, 69]];
const BASS4 = [0, -1, -1, -1, 0, -1, 12, -1, -1, -1, 0, -1, 7, -1, 12, -1];
const LEAD4 = [[0, 83, 6], [6, 79, 2], [8, 78, 4], [12, 74, 4], [16, 76, 10], [28, 74, 2], [30, 76, 2], [32, 79, 6], [38, 83, 2], [40, 81, 4], [44, 79, 4], [48, 78, 6], [54, 76, 2], [56, 74, 8], [64, 76, 4], [68, 79, 4], [72, 84, 6], [78, 83, 2], [80, 83, 6], [86, 79, 10], [96, 76, 4], [100, 79, 4], [104, 83, 4], [108, 86, 4], [112, 84, 3], [115, 83, 3], [118, 81, 10]];
// The steel's song: palm-muted guitar, double kick and a soaring lead, eight bars in E minor: Em, Em, C, D, Em, G, Am, Bm
const CH5 = [[40, 59, 64, 67, 71], [40, 59, 62, 67, 71], [36, 60, 64, 67, 71], [38, 57, 62, 66, 69], [40, 59, 64, 67, 71], [43, 59, 62, 67, 71], [45, 60, 64, 67, 69], [47, 59, 62, 66, 69]];
const BASS5 = [0, -1, 0, 0, 0, -1, 0, 0, 0, -1, 0, 0, 0, -1, 0, 0];                    // the gallop
const LEAD5 = [[0, 76, 6], [6, 79, 2], [8, 78, 2], [10, 76, 2], [12, 74, 4], [16, 71, 8], [26, 74, 2], [28, 76, 4], [32, 79, 6], [38, 78, 2], [40, 76, 4], [44, 79, 4], [48, 81, 6], [54, 79, 2], [56, 78, 8], [64, 83, 6], [70, 81, 2], [72, 79, 2], [74, 78, 2], [76, 76, 4], [80, 79, 4], [84, 83, 4], [88, 86, 8], [96, 84, 4], [100, 83, 2], [102, 81, 2], [104, 79, 4], [108, 76, 4], [112, 78, 2], [114, 79, 2], [116, 78, 2], [118, 74, 2], [120, 71, 8]];
const mapped = l => new Map(l.map(n => [n[0], n]));
const SONGS = [{ bpm: 104, CH: CH1, BASS: BASS1, lead: mapped(LEAD1), key: 0 }, { bpm: 92, CH: CH2, BASS: BASS2, lead: mapped(LEAD2), key: 3, reef: true }, { bpm: 112, CH: CH3, BASS: BASS3, lead: mapped(LEAD3), key: 3, fire: true }, { bpm: 126, CH: CH4, BASS: BASS4, lead: mapped(LEAD4), key: 5, frost: true }, { bpm: 138, CH: CH5, BASS: BASS5, lead: mapped(LEAD5), key: 5, steel: true }];   // key: how far its bells sit above D
let song = SONGS[0], CH = CH1, S16 = 60 / 104 / 4, echo = null;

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
  const dl = delay = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(); dl.delayTime.value = S16 * 3; echo = dl; fb.gain.value = 0.34; wet.gain.value = 0.26; band.connect(dl); fx.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(filter);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // two guitar amps: whatever goes in is squashed until it growls, then the fizz is taken off
  const drive = (k, cut, vol) => { const g = ac.createGain(), s = ac.createWaveShaper(), l = ac.createBiquadFilter(), h = ac.createBiquadFilter(), o = ac.createGain(), c = new Float32Array(1025); for (let i = 0; i < 1025; i++) c[i] = Math.tanh((i / 512 - 1) * k); s.curve = c; s.oversample = '2x'; l.type = 'lowpass'; l.frequency.value = cut; h.type = 'highpass'; h.frequency.value = 75; o.gain.value = vol; g.connect(s).connect(l).connect(h).connect(o).connect(band); amps.push(o); return g; };
  amp = drive(9, 2700, 0.2); solo = drive(5, 3600, 0.13);
  grindG = hum('bandpass', 4200, 2.4);
  windG = hum('bandpass', 700, 0.6); carveG = hum('bandpass', 2600, 0.8); humG = hum('lowpass', 95, 1);
}
function sixteenth(n, t) {
  if (song.reef) return reef(n, t); if (song.fire) return fire(n, t); if (song.frost) return frost(n, t); if (song.steel) return steel(n, t);
  const BASS = song.BASS, leadAt = song.lead;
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
// Swaying drums, a round bass, plucked chords off the beat, marimba ripples, then a singing steel-pan lead.
const pan = (p, t, len, v) => { tone('sine', hz(p), t, len, v, band, { a: 0.008 }); tone('sine', hz(p) * 2.01, t, len * 0.6, v * 0.45, band); tone('triangle', hz(p) * 3.02, t, len * 0.2, v * 0.16, band); };
function reef(n, t) {
  const i = n % 16, bar = (n >> 4) % 8, c = CH[bar]; if (i % 2) t += S16 * 0.2;
  if (i === 0 || i === 6 || i === 8 || (i === 14 && bar % 2)) tone('sine', 120, t, 0.26, i === 0 || i === 8 ? 0.62 : 0.36, band, { to: 40 });
  if (i === 4 || i === 12) { hit(t, 0.12, 0.17, 'bandpass', 2100); tone('triangle', 330, t, 0.06, 0.13, band, { to: 250 }); }
  if (i % 2 === 0 || level > 0) hit(t, i % 4 === 2 ? 0.075 : 0.04, i % 4 === 2 ? 0.075 : 0.032, 'highpass', 6500);              // a shaker
  if (level > 1 && (i === 3 || i === 11 || i === 15)) tone('sine', i === 15 ? 420 : 310, t, 0.13, 0.13, band, { to: i === 15 ? 300 : 230 });    // hand drums
  const b = song.BASS[i]; if (b >= 0) { tone('sine', hz(c[0] + b), t, 0.36, 0.34, band); tone('sawtooth', hz(c[0] + b), t, 0.26, 0.12, band, { cut: 380 }); }
  if (i === 0) for (const p of c.slice(1)) for (const k of [-5, 5]) tone('sawtooth', hz(p) * 2 ** (k / 1200), t, S16 * 17, 0.02, band, { a: 0.6, cut: 950 });
  if (i === 2 || i === 10 || (i === 7 && bar % 2)) c.slice(1).forEach((p, k) => tone('triangle', hz(p + 12), t + k * 0.012, 0.2, 0.05, band));
  if (level > 0 && i % 2 === 0) { const p = c[1 + [0, 1, 2, 3, 2, 3, 1, 2][(n >> 1) % 8]] + 12; tone('sine', hz(p), t, 0.3, 0.12, band); tone('sine', hz(p) * 4, t, 0.05, 0.05, band); }
  if (level > 1) { const l = song.lead.get(n % 128); if (l) pan(l[1], t, S16 * l[2] * 1.25, 0.13); }
  if (level > 2 && i % 8 === 6) for (let k = 0; k < 3; k++) tone('sine', hz(c[4] + 24) * (1 + k * 0.12), t + k * 0.07, 0.08, 0.035, band, { to: hz(c[4] + 24) * (1.5 + k * 0.2) });   // bubbles
}
// Toms and a steady heartbeat, a plucked rolling bass, warm chords, kalimba sparks, then a flute and horn together.
function fire(n, t) {
  const i = n % 16, bar = (n >> 4) % 8, c = CH[bar]; if (i % 2) t += S16 * 0.1;
  if (i % 4 === 0) tone('sine', 130, t, 0.25, i ? 0.46 : 0.66, band, { to: 40 });
  const tom = { 3: 150, 6: 190, 10: 150, 11: 128, 14: 210, 15: 170 }[i]; if (tom && (level > 0 || i > 9)) tone('sine', tom, t, 0.19, 0.2, band, { to: tom * 0.6 });
  if (i === 4 || i === 12) { hit(t, 0.15, 0.2, 'bandpass', 1700); tone('triangle', 230, t, 0.08, 0.14, band, { to: 150 }); }
  hit(t, i % 4 === 2 ? 0.08 : 0.03, i % 4 === 2 ? 0.07 : 0.026, 'highpass', 7500);
  const b = song.BASS[i]; if (b >= 0) { tone('sawtooth', hz(c[0] + b), t, 0.19, 0.2, band, { cut: 420 }); tone('sine', hz(c[0] + b), t, 0.22, 0.2, band); }
  if (i === 0) for (const p of c.slice(1)) for (const k of [-4, 4]) tone('sawtooth', hz(p) * 2 ** (k / 1200), t, S16 * 17, 0.024, band, { a: 0.4, cut: 1050 });
  if (level > 0) { const o = [0, 2, 3, 1, 2, 3, 1, 2][n % 8]; if (i % 8 !== 7) { const p = c[1 + o] + 12; tone('sine', hz(p), t, 0.26, 0.085, band); tone('triangle', hz(p) * 2, t, 0.09, 0.03, band); } }
  if (level > 1) { const l = song.lead.get(n % 128); if (l) { const f = hz(l[1]), len = S16 * l[2] * 1.2; tone('triangle', f, t, len, 0.13, band, { a: 0.03 }); tone('sine', f * 2, t, len, 0.03, band, { a: 0.04 }); tone('sawtooth', f / 2, t, len, 0.05, band, { a: 0.05, cut: 1100 }); } }
  if (level > 2 && (i === 0 || i === 6)) c.slice(2).forEach((p, k) => tone('sawtooth', hz(p + 12), t + k * 0.008, 0.2, 0.026, band, { a: 0.012, cut: 1900 }));
}
// A big slow beat with quick brushed hats, a soft round bass, glassy bells and a whistled tune.
const glass = (p, t, len, v) => { tone('sine', hz(p), t, len, v, band); tone('sine', hz(p) * 2.76, t, len * 0.4, v * 0.28, band); tone('sine', hz(p) * 5.4, t, len * 0.14, v * 0.12, band); };
function frost(n, t) {
  const i = n % 16, bar = (n >> 4) % 8, c = CH[bar]; if (i % 2) t += S16 * 0.16;
  if (i === 0 || i === 6 || (i === 10 && bar % 2)) tone('sine', 128, t, 0.3, i ? 0.44 : 0.68, band, { to: 40 });
  if (i === 8) { hit(t, 0.24, 0.26, 'bandpass', 1900); hit(t, 0.12, 0.1, 'highpass', 5000); tone('triangle', 200, t, 0.12, 0.17, band, { to: 135 }); }
  if (i % 2 === 0 || level > 0) hit(t, i % 8 === 4 ? 0.12 : 0.035, i % 2 ? 0.024 : 0.055, 'highpass', 8500);
  const b = song.BASS[i]; if (b >= 0) { tone('triangle', hz(c[0] + b), t, 0.3, 0.3, band, { cut: 700 }); tone('sine', hz(c[0] + b), t, 0.34, 0.2, band); }
  if (i === 0) for (const p of c.slice(1)) for (const k of [-6, 6]) tone('sawtooth', hz(p) * 2 ** (k / 1200), t, S16 * 17, 0.022, band, { a: 0.5, cut: 1500 });
  if (level > 0) { const o = [3, 1, 2, 0, 3, 2, 1, 2][(n + (bar & 1)) % 8]; if (i % 2 === 0 || i % 8 === 3) glass(c[1 + o] + 24, t, 0.4, 0.065); }
  if (level > 1) { const l = song.lead.get(n % 128); if (l) { const len = S16 * l[2] * 1.25; tone('sine', hz(l[1]), t, len, 0.14, band, { a: 0.03 }); tone('triangle', hz(l[1]), t, len, 0.045, band, { a: 0.03 }); glass(l[1] + 12, t, len * 0.6, 0.03); } }
  if (level > 2 && (i === 4 || i === 12)) c.slice(2).forEach((p, k) => glass(p + 12, t + k * 0.02, 0.35, 0.045));
}
// Galloping guitar with big ringing chords, double kick, then quick picking, then the solo, and at last its harmony.
function steel(n, t) {
  const i = n % 16, bar = (n >> 4) % 8, c = CH[bar], r = c[0], ring = i === 0 || i === 6 || (i === 12 && bar % 2 === 1);
  const chord = (len, v) => { for (const [k, w] of [[0, 1], [7, 0.8], [12, 0.6]]) tone('sawtooth', hz(r + k), t, len, v * w, amp, { a: 0.004 }); };
  if (ring) chord(S16 * (i === 0 ? 5.5 : 4.5), 0.3); else if (song.BASS[i] >= 0 && i !== 1 && i !== 7) chord(S16 * 0.8, 0.15);
  if (song.BASS[i] >= 0) tone('sawtooth', hz(r), t, S16 * 1.3, 0.16, band, { cut: 380 });
  const kick = i % 8 === 0 || i === 6 || i === 10 || (level > 0 && bar % 2 && i > 7 && i !== 12); if (kick) tone('sine', 140, t, 0.17, i % 8 ? 0.42 : 0.64, band, { to: 44 });
  if (i === 4 || i === 12) { hit(t, 0.2, 0.3, 'bandpass', 1900); tone('triangle', 215, t, 0.11, 0.2, band, { to: 140 }); }
  if (bar === 7 && i > 11 && level > 0) tone('sine', [220, 190, 155, 120][i - 12], t, 0.18, 0.3, band, { to: 70 });
  if (i % 4 === 0) hit(t, 0.09, 0.07, 'highpass', 7000); else if (level > 0 && i % 2 === 0) hit(t, 0.035, 0.045, 'highpass', 9000);
  if (i === 0 && bar % 4 === 0) hit(t, 1.1, 0.16, 'highpass', 5200);
  if (level > 0 && i % 2 === 0) { const p = c[1 + [0, 2, 3, 2, 1, 3, 2, 3][(n >> 1) % 8]] + 12; tone('triangle', hz(p), t, 0.17, 0.085, band); tone('square', hz(p), t, 0.1, 0.018, band, { cut: 2400 }); }
  if (level > 1) { const l = song.lead.get(n % 128); if (l) { const len = S16 * l[2] * 1.1; tone('sawtooth', hz(l[1]), t, len, 0.3, solo, { a: 0.012 }); tone('triangle', hz(l[1]), t, len, 0.07, band, { a: 0.012 }); if (level > 2) { const h = [...c.slice(1), ...c.slice(1).map(p => p + 12), ...c.slice(1).map(p => p + 24)].filter(p => p < l[1] - 2).pop(); if (h) tone('triangle', hz(h), t, len, 0.09, band, { a: 0.02 }); } } }
}
// One song into the next without missing a beat: the old one fades on its own channel while the new one
// starts on the beat with a cymbal, and opens up from a murmur as he drops towards the river.
function handOver(t) {
  const old = band; song = coming; coming = null; CH = song.CH; S16 = 60 / song.bpm / 4; stepN = 0; echo.delayTime.setTargetAtTime(S16 * 3, t, 0.1);
  band = ac.createGain(); band.gain.setValueAtTime(0.0001, t); band.gain.exponentialRampToValueAtTime(0.75, t + 0.25); band.connect(filter); band.connect(delay); for (const o of amps) { o.disconnect(); o.connect(band); }
  old.gain.setValueAtTime(0.75, t); old.gain.exponentialRampToValueAtTime(0.0008, t + 1.1); setTimeout(() => old.disconnect(), 1800);
  hit(t, 1.6, 0.2, 'highpass', 5200, fx); tone('sine', 120, t, 0.5, 0.5, fx, { to: 38 });
}
function tick() { if (!on || paused || ac.state !== 'running') return; if (at < ac.currentTime - 0.1) at = ac.currentTime + 0.05; while (at < ac.currentTime + 0.14) { if (coming && stepN % 4 === 0) handOver(at); sixteenth(stepN++, at); at += S16; } }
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
  get bpm() { return song.bpm; },
  segue(i) { const s = SONGS[i] || SONGS[0]; if (!ok() || !on) { this.song(i); return; } coming = s; const t = ac.currentTime; filter.frequency.cancelScheduledValues(t); filter.frequency.setTargetAtTime(900, t, 0.05); filter.frequency.setTargetAtTime(5000, t + 0.6, 1.1); },
  song(i) { coming = null; song = SONGS[i] || SONGS[0]; CH = song.CH; S16 = 60 / song.bpm / 4; stepN = 0; if (ac) { at = ac.currentTime + 0.12; echo.delayTime.setTargetAtTime(S16 * 3, ac.currentTime, 0.1); } },
  calm() { if (filter) filter.frequency.setTargetAtTime(16000, ac.currentTime, 0.2); },
  air(a) { if (filter) filter.frequency.setTargetAtTime(a ? 750 : 16000, ac.currentTime, a ? 0.06 : 0.12); },
  wind(v, carve, near) { if (!ac) return; const t = ac.currentTime; windG.gain.setTargetAtTime(v * 0.05, t, 0.15); carveG.gain.setTargetAtTime(v * carve * 0.09, t, 0.06); humG.gain.setTargetAtTime(near * 0.9, t, 0.2); },
  grind(k) { if (grindG) grindG.gain.setTargetAtTime(k * 0.16, ac.currentTime, 0.03); },
  // a pickup climbs the chord that is playing, higher as the chain grows
  collect(chain, big) { if (!ok()) return; const c = CH[((stepN >> 4) % 8)], i = (chain - 1) % 12, p = c[1 + i % 4] + 12 + 12 * Math.floor(i / 4 % 2); bell(p, ac.currentTime, 0.13); if (big) bell(p + 12, ac.currentTime + S16, 0.1); },
  sfx(k, x) {
    if (!ok()) return; const t = ac.currentTime, c = CH[(stepN >> 4) % 8], K = song.key;
    if (k === 'planet') { tone('sine', 180 - x * 35, t, 0.3, 0.45, fx, { to: 60 }); c.slice(1).forEach((p, i) => bell(p + 12, t + i * 0.05, 0.11, 0.8)); }
    else if (k === 'grow') c.slice(1).forEach((p, i) => tone('triangle', hz(p + 12), t + i * 0.07, 0.4, 0.13, fx));
    else if (k === 'quest') [74, 78, 81, 86].forEach((p, i) => bell(p + K, t + i * 0.09, 0.15, 0.9));
    else if (k === 'bump') { tone('sine', 150, t, 0.28, 0.6, fx, { to: 45 }); hit(t, 0.12, 0.3, 'lowpass', 900, fx); tone('triangle', 420, t + 0.05, 0.3, 0.14, fx, { to: 190 }); }
    else if (k === 'gulp') { tone('sine', 420, t, 0.8, 0.45, fx, { to: 40 }); tone('sine', 70, t + 0.95, 0.25, 0.4, fx, { to: 380 }); }
    else if (k === 'charge') { hit(t, 1.1, 0.12 + 0.2 * x, 'bandpass', 900, fx); tone('sawtooth', 110, t, 1, 0.05 + 0.06 * x, fx, { a: 0.02, to: 420 + 300 * x, cut: 1400 }); c.slice(1).forEach((p, i) => tone('triangle', hz(p + 12), t + i * 0.05, 0.35, 0.12, fx)); }
    else if (k === 'trick-ollie') { hit(t, 0.05, 0.34, 'bandpass', 1900, fx); tone('triangle', 190 + 60 * x, t, 0.12, 0.3, fx, { to: 120 }); tone('sine', 300, t + 0.02, 0.24 + 0.22 * x, 0.12 + 0.12 * x, fx, { to: 720 + 700 * x }); if (x >= 1) c.slice(1).forEach((p, i) => bell(p + 24, t + 0.05 + i * 0.045, 0.09)); }
    else if (k === 'swipe') hit(t, 0.09, 0.16, 'bandpass', x > 0 ? 2600 : 1500, fx);
    else if (k === 'flip') { hit(t, 0.32, 0.26, 'bandpass', 1300, fx); tone('sine', x > 0 ? 320 : 620, t, 0.42, 0.16, fx, { to: x > 0 ? 720 : 280 }); }
    else if (k === 'round') bell(c[1 + (x - 1) % 4] + 24, t, 0.13);
    else if (k === 'landed') c.slice(1).forEach((p, i) => { bell(p + 12, t + i * 0.05, 0.13); if (x > 1) bell(p + 24, t + 0.22 + i * 0.05, 0.1); });
    else if (k === 'wind') { tone('triangle', hz(c[x] + 12), t, 0.2, 0.13, fx); if (x === 4) c.slice(1).forEach((p, i) => bell(p + 12, t + i * 0.03, 0.1)); }
    else if (k === 'geyser') { hit(t, 0.7, 0.34, 'bandpass', 1500, fx); hit(t, 0.35, 0.2, 'highpass', 4200, fx); tone('sine', 150, t, 0.5, 0.32, fx, { to: 620 }); c.slice(2).forEach((p, i) => bell(p + 12, t + 0.08 + i * 0.05, 0.08)); }
    else if (k === 'rumble') { hit(t, 0.9, 0.26, 'lowpass', 190, fx); tone('sine', 52, t, 0.8, 0.22, fx, { a: 0.2, to: 74 }); }
    else if (k === 'lip') { hit(t, 0.35, 0.24, 'bandpass', 3400, fx); tone('triangle', 240, t, 0.5 + x * 0.3, 0.17, fx, { to: 620 + 420 * x }); c.slice(2).forEach((p, i) => bell(p + 24, t + 0.06 + i * 0.05, 0.05 + 0.03 * x)); }
    else if (k === 'spin') { hit(t, 0.4, 0.2, 'bandpass', 2300, fx); tone('sine', 420, t, 0.4, 0.13, fx, { to: 860 }); }
    else if (k === 'splash') { hit(t, 1.2, 0.3, 'highpass', 3800, fx); hit(t, 0.5, 0.34, 'bandpass', 900, fx); c.slice(1).forEach((p, i) => bell(p + 12, t + i * 0.04, 0.13, 1)); }      // onto the next slope
    else if (k === 'thud') { tone('sine', 105, t, 0.26, 0.34, fx, { to: 38 }); hit(t, 0.16, 0.16, 'lowpass', 700, fx); }
    else if (k === 'rail') { hit(t, 0.12, 0.3, 'bandpass', 3600, fx); for (const [f, v] of [[1, 0.12], [2.76, 0.07], [5.4, 0.035]]) tone('sine', 620 * f, t, 0.5, v, fx); c.slice(2).forEach((p, i) => bell(p + 12 + (x > 1 ? 12 : 0), t + 0.04 + i * 0.04, 0.08)); }      // steel on steel
    else if (k === 'boing') { tone('sine', 170, t, 0.42, 0.4, fx, { to: 760 }); tone('sine', 340, t + 0.05, 0.3, 0.14, fx, { to: 1250 }); c.slice(2).forEach((p, i) => bell(p + 12, t + 0.06 + i * 0.05, 0.08)); }
    else if (k === 'flow') { hit(t, 0.8, 0.13, 'bandpass', 1500, fx); c.slice(1).forEach((p, i) => tone('sine', hz(p + 12), t + i * 0.06, 0.35, 0.09, fx)); }
    else if (k === 'jump') tone('triangle', 260, t, 0.3, 0.16, fx, { to: 700 });
    else if (k === 'land') { tone('sine', 120, t, 0.18, 0.4, fx, { to: 50 }); hit(t, 0.2, 0.14, 'bandpass', 1800, fx); }
    else if (k === 'ready') [69, 74, 78, 81].forEach((p, i) => tone('triangle', hz(p + K), t + i * 0.12, 0.6, 0.13, fx));
    else if (k === 'warp') { tone('sawtooth', 80, t, x * 0.8, 0.1, fx, { a: 0.7, to: 640, cut: 1500 }); tone('sine', 82, t, 0.8, 0.34, fx, { a: 0.06, to: 38 }); }
    else if (k === 'gale') {                                            // wind: gathers through the jump, opens up at the ring, then streams away
      for (const [f0, f1, f2, q, v] of [[260, 1500, 620, 0.7, 0.62], [900, 4200, 1900, 1.1, 0.26]]) {
        const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; l.type = 'bandpass'; l.Q.value = q;
        l.frequency.setValueAtTime(f0, t); l.frequency.exponentialRampToValueAtTime(f1, t + x.hang + 0.12); l.frequency.exponentialRampToValueAtTime(f2, t + x.len);
        g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(v, t + x.hang + 0.08); g.gain.exponentialRampToValueAtTime(v * 0.4, t + x.hang + 0.9); g.gain.linearRampToValueAtTime(0.0001, t + x.len);
        s.connect(l).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + x.len + 0.05);
      }
    }
    else if (k === 'ring') { c.slice(1).forEach((p, i) => { bell(p + 24, t + i * 0.035, 0.1, 1.1); tone('sine', hz(p + 12), t, 1.2, 0.06, fx, { a: 0.05 }); }); }
    else if (k === 'arrive') [62, 66, 69, 74, 78, 81, 86, 90].forEach((p, i) => bell(p + K, t + i * 0.08, 0.15, 1.8));
    else if (k === 'drift') [78, 74, 69].forEach((p, i) => bell(p + K, t + i * 0.2, 0.12, 1));
  }
};
