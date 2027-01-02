// The river, the reel and a slow guitar, all made in the browser. Nothing plays until the first touch.
import { TUNINGS, notesIn } from './guitar.js';
let ac, out, musicG, soundG, birdG, guitarG, natureG, water, flow = 0, solo = null, reelT = 0, birdT = 3, step = 0, next = 0, strings = {};
const level = { music: .6, sound: .8 };                                         // the two sliders, 0 to 1
// Sounds start a moment from now, never "now": by the time the sound card gets to "now" it has already passed, and a sound that starts late skips its soft beginning and pops.
const soon = () => ac.currentTime + .01 + Math.min(.03, ac.baseLatency || .01);
const hz = n => 440 * 2 ** ((n - 69) / 12), rnd = Math.random;
function pluck(n) {                                                          // a plucked string: a burst of noise, going round and round
  if (strings[n]) return strings[n];
  const sr = ac.sampleRate, N = Math.round(sr / hz(n)), len = Math.round(sr * (n < 60 ? 4.2 : 3)), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0); let lp = 0;
  let mid = 0; for (let i = 0; i < N; i++) { lp += (rnd() * 2 - 1 - lp) * .42; d[i] = lp; mid += lp / N; } for (let i = 0; i < N; i++) d[i] -= mid;          // centred, or every note carries a thump too low to hear as a note
  for (let i = N; i < len; i++) d[i] = (d[i - N] * .5 + d[i - N + (i > N ? -1 : 0)] * .5) * .9962;
  const ring = Math.round(sr * .6), edge = Math.round(sr * .002); for (let i = ring; i < len; i++) d[i] *= ((len - i) / (len - ring)) ** 2; for (let i = 0; i < edge; i++) d[i] *= i / edge;          // a low string rings for a long time: let it die away slowly, because stopping it short sounds like a click
  b.tune = hz(n) * (N + .5) / sr; return strings[n] = b;       // tune: a string can only be a whole number of samples long, so this much faster or slower puts it exactly on the note
}
function noiseBuf(s) {                                                         // the end melts into the beginning, so it goes round without a seam
  const n = Math.round(ac.sampleRate * s), m = Math.round(ac.sampleRate * .25), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), more = new Float32Array(m); let l = 0;
  for (let i = 0; i < n + m; i++) { l = l * .96 + (rnd() * 2 - 1) * .2; if (i < n) d[i] = l; else more[i - n] = l; } for (let i = 0; i < m; i++) { const k = i / m * Math.PI / 2; d[i] = d[i] * Math.sin(k) + more[i] * Math.cos(k); } return b;
}
// The rough voices. True square and saw waves have hard corners that sound like a broken speaker, so these keep only the first few overtones.
const ROUGH = { square: [0, 1, 0, .22], sawtooth: [0, 1, .4, .18, .08] }, waves = {};
const voice = (o, type) => { if (ROUGH[type]) o.setPeriodicWave(waves[type] ||= ac.createPeriodicWave(new Float32Array(ROUGH[type].length), new Float32Array(ROUGH[type]))); else o.type = type; };
let nb;
function burst(f0, f1, len, vol, q = 1, type = 'bandpass', t = soon()) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; try { f.frequency.automationRate = 'k-rate'; } catch { /* older browsers just work a little harder */ } f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.03, len * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(soundG); s.start(t, rnd() * 8); s.stop(t + len + .05); }
function tone(f0, f1, len, vol, type = 'sine', t = soon(), to = soundG) { const o = ac.createOscillator(), g = ac.createGain(); voice(o, type); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .05); }
// Sixteen bars in G, thumb on the bass and a slow tune over it.
const CH = [[43, 55, 59, 62], [43, 55, 59, 62], [48, 55, 60, 64], [43, 55, 59, 62], [40, 55, 59, 64], [40, 55, 59, 64], [50, 57, 62, 66], [50, 57, 60, 66], [43, 55, 59, 62], [47, 54, 59, 62], [48, 55, 60, 64], [48, 55, 60, 64], [43, 55, 59, 62], [50, 57, 60, 66], [43, 55, 59, 62], [43, 55, 59, 62]];
const TUNE = { 0: 71, 3: 74, 6: 71, 8: 69, 11: 67, 16: 72, 19: 71, 22: 69, 24: 67, 32: 67, 35: 71, 38: 74, 40: 76, 44: 74, 48: 74, 52: 69, 56: 72, 60: 69, 64: 71, 67: 74, 70: 79, 72: 78, 75: 74, 80: 76, 84: 72, 88: 67, 91: 69, 96: 71, 100: 67, 104: 69, 107: 66, 112: 67 };
// Every string the guitar uses. They're plucked one a frame ahead of time, so making them never holds up the game or the sound.
const ALL = [...new Set([...CH.flat(), ...Object.values(TUNE), 55, 62, 67, 71, 74, 79, ...notesIn(TUNINGS.key)])];
function play(n, t, v, to = musicG) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = pluck(n); s.playbackRate.value = s.buffer.tune; g.gain.value = v; s.connect(g).connect(to); s.start(t); return { n, s, g }; }
// The chord in each bar, and the bars on their way to the speakers.
const NAMES = ['G', 'G', 'C', 'G', 'Em', 'Em', 'D', 'D', 'G', 'Bm', 'C', 'C', 'G', 'D', 'G', 'G'], bars = [];
// The guitar in your hands. ringing: who is holding which strings down.
const ringing = new Map(), MOST = 16;
function damp(v, slow) { const t = ac.currentTime; v.g.gain.setTargetAtTime(0, t, slow); try { v.s.stop(t + slow * 7); } catch { /* it has already rung out */ } }
function band() {
  while (next < ac.currentTime + .6) { const bar = CH[(step >> 3) % 16], e = step % 8, rest = Math.floor(step / 128) % 2; const t = next + (rnd() * .012);
    if (e === 0) { bars.push([next, NAMES[(step >> 3) % 16]]); if (bars.length > 4) bars.shift(); }
    if (e === 0) play(bar[0], t, .34); if (e === 4) play(bar[1], t, .2); if (e === 2 || e === 6) play(bar[2], t, .13); if (e === 3 || e === 7) play(bar[3], t, .12);
    const m = TUNE[step % 128]; if (m && !rest) play(m, t, .26); step++; next += .29; }
}
export const audio = {
  level,
  wake() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' }); out = ac.createGain(); out.gain.value = .85; const cap = ac.createDynamicsCompressor(); cap.threshold.value = -9; cap.knee.value = 6; cap.ratio.value = 12; cap.attack.value = .003; cap.release.value = .2; const even = ac.createGain(); even.gain.value = .653; out.connect(cap).connect(even).connect(ac.destination);       // keeps loud moments from crackling. The limiter adds 3.7 dB of its own, so take that back off
    musicG = ac.createGain(); musicG.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; musicG.connect(lp).connect(out); soundG = ac.createGain(); soundG.gain.value = 0; soundG.connect(out); natureG = ac.createGain(); natureG.gain.value = solo === null ? 1 : .4; natureG.connect(soundG); birdG = ac.createGain(); birdG.gain.value = 2; birdG.connect(natureG); guitarG = ac.createGain(); const wood = ac.createBiquadFilter(); wood.type = 'peaking'; wood.frequency.value = 190; wood.Q.value = .8; wood.gain.value = 4; guitarG.connect(wood).connect(soundG); nb = noiseBuf(9); water = ac.createGain(); water.gain.value = .1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .4; const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2200; soft.Q.value = .5; s.connect(f).connect(soft).connect(water).connect(natureG); s.start(); next = ac.currentTime + 1; this.apply(); } if (ac.state !== 'running') ac.resume(); } catch { ac = null; } },
  apply() { if (!ac) return; musicG.gain.setTargetAtTime((solo ?? level.music) ** 2, ac.currentTime, .05); soundG.gain.setTargetAtTime(level.sound ** 2 * 1.5625, ac.currentTime, .05); },
  hush(h) { if (ac) h ? ac.suspend() : ac.resume(); },
  // While the guitar is out, the river's song can play along or rest. null gives it back to the Music slider.
  // The river and the birds step back too, so they don't talk over you.
  song(at) { solo = at; this.apply(); if (ac) natureG.gain.setTargetAtTime(at === null ? 1 : .4, ac.currentTime, .4); },
  // Pluck some strings, and let them go. by: whose finger it is. These start at once instead of a moment from now: a plucked string needs no soft beginning, and your hands notice a delay.
  strum(by, notes, k = 1) {
    if (!ac) return; this.rest(by, .06); for (const [who, vs] of ringing) if (notes.length > 1 && vs.length > 1) this.rest(who, .12); else for (const v of vs) if (notes.includes(v.n)) damp(v, .06);          // a new chord takes over from the old one
    while ([...ringing.values()].reduce((a, vs) => a + vs.length, 0) > MOST) this.rest(ringing.keys().next().value, .12);
    ringing.set(by, notes.map((n, i) => play(n, i ? ac.currentTime + i * .017 : 0, (notes.length > 1 ? .2 : .42) * k, guitarG)));
  },
  rest(by, slow = .5) { const vs = ringing.get(by); if (!vs || !ac) return; ringing.delete(by); for (const v of vs) damp(v, slow); },
  // More strings to make ahead of time, for a tuning that needs them
  want(notes) { for (const n of notes) if (!ALL.includes(n)) ALL.push(n); },
  // The chord you can hear in the river's song right now, or nothing when it isn't playing
  chord() { if (!ac || ac.state !== 'running' || !(solo ?? level.music)) return ''; const t = ac.currentTime - (ac.outputLatency || ac.baseLatency || 0); return bars.findLast?.(b => b[0] <= t)?.[1] || ''; },
  // The rapids are loud enough to hear, but never so loud that the limiter squeezes everything else.
  tick(dt, rough, speed) { if (!ac || ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .1; const n = ALL.find(n => !strings[n]); if (n) pluck(n); band(); const now = .07 + rough * .24 + speed * .012; if (Math.abs(now - flow) > .004) water.gain.setTargetAtTime(flow = now, ac.currentTime, .4); if ((birdT -= dt) < 0) { birdT = 3 + rnd() * 9; const b = 2300 + rnd() * 1700, n = 2 + Math.floor(rnd() * 4), v = .012 + rnd() * .02; for (let i = 0; i < n; i++) tone(b * (1 + rnd() * .1), b * (.8 + rnd() * .5), .09 + rnd() * .1, v, 'sine', soon() + i * .17, birdG); } },
  // bird calls. pan: -1 left to 1 right. near: 0 to 1
  sing(what, pan, near) { if (!ac || ac.state !== 'running') return; const t = soon() + .01, p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(birdG); setTimeout(() => p.disconnect(), 5000); const v = .02 + near * .07, n = (a, b, at, len, k = 1, type = 'sine') => tone(a, b, len, v * k, type, t + at, p), rep = (c, gap, f) => { for (let i = 0; i < c; i++) f(i * gap, i); };
    if (what === 'conkaree' && rnd() < .25) return rep(2 + (rnd() * 2 | 0), .42, a => { n(2700, 1500, a, .05, 1.3, 'triangle'); n(1900, 1100, a + .012, .05, .8, 'square'); });       // a plain "check"
    if (what === 'conkaree') { n(1500, 1750, 0, .1, 1.1); n(2250, 2050, .01, .08, .5); n(2500, 2850, .15, .12, 1.2); rep(27, .027, (a, i) => { const k = (i < 3 ? .5 + i * .2 : 1) * (1 - i * .022), f = 3750 - i * 22; n(f, f * .8, .31 + a, .025, 1.25 * k); n(f * 1.32, f * 1.1, .31 + a, .02, .4 * k); }); }       // conk-la-REEE
    if (what === 'cheer') { rep(3, .34, a => n(4100, 1900, a, .27)); rep(5, .16, a => n(2100, 2700, 1.1 + a, .1)); }
    if (what === 'teakettle') rep(4, .36, a => { n(3300, 2500, a, .09, 1.1); n(2300, 2900, a + .1, .08, 1.1); n(3700, 2700, a + .2, .1, 1.1); });
    if (what === 'sweet') rep(7, .19, a => n(3900, 5000, a, .1));
    if (what === 'hoot') for (const [a, f, l] of [[0, 330, .16], [.3, 330, .16], [.62, 345, .2], [.98, 360, .5], [1.75, 330, .16], [2.05, 330, .16], [2.37, 345, .2], [2.73, 385, .7]]) { n(f, f * .82, a, l, 1.7, 'triangle'); }
    if (what === 'rattle') rep(17, .055, a => n(3100, 2300, a, .035, .8, 'square'));
    if (what === 'whistle') rep(6, .21, (a, i) => n(2500 + i * 90, 3300 + i * 60, a, .11));
    if (what === 'eagle') rep(7, .14, (a, i) => n(3600 - i * 190, 2700 - i * 120, a, .11, 1.1));
    if (what === 'honk') rep(3, .42, a => { n(330, 470, a, .13, 1.1, 'sawtooth'); n(560, 480, a + .14, .16, 1, 'sawtooth'); });
    if (what === 'whine') rep(2, .6, a => n(900, 1900, a, .42, .9));
    if (what === 'croak') rep(2, .38, a => n(150, 95, a, .26, 1.3, 'sawtooth'));
    if (what === 'kak') rep(9, .15, (a, i) => { n(1750, 1500, a, .1, .8 + i * .03, 'sawtooth'); n(2900, 2500, a, .08, .35, 'square'); });
    if (what === 'kronk') rep(2 + (rnd() * 2 | 0), .46, a => { n(330, 250, a, .26, 1.1, 'sawtooth'); n(660, 540, a + .01, .2, .5, 'square'); });
    if (what === 'slur') { rep(3, .24, a => n(4700, 3100, a, .2, 1.2)); rep(6, .09, (a, i) => n(3300 + (i * 7 % 4) * 450, 4300 - (i * 5 % 3) * 600, .78 + a, .06, .8)); }       // three slurred notes, then a jumble
    if (what === 'burry') rep(5, .4, (a, i) => { const f = [2300, 2700, 2100, 2600, 2200][i]; rep(7, .035, (b, j) => n(f * (j % 2 ? 1.12 : .95), f * (j % 2 ? .98 : 1.1), a + b, .034, .95, 'triangle')); });
    if (what === 'zeezee') { rep(4, .15, a => n(5000, 5050, a, .1, .95)); n(3900, 3850, .64, .15, 1); n(5200, 5250, .82, .22, 1); }
    if (what === 'wail') { n(560, 830, 0, .42, 1.5); n(830, 840, .36, .8, 1.6); n(840, 590, 1.1, .55, 1.4); }
    if (what === 'purr') rep(14, .05, (a, i) => n(230 + i * 6, 170 + i * 5, a, .045, 1.5 * (1 - i * .04), 'triangle'));
    if (what === 'seee') rep(2, .62, a => rep(8, .055, (b, i) => n(6900 - i * 25, 6700, a + b, .054, .62)));
    if (what === 'laugh') rep(9, .13, a => n(1500, 1150, a, .08, 1.1, 'triangle'));
    if (what === 'drum') rep(17, .062, (a, i) => n(420, 180, a, .035, 2 * (1 - i * .035), 'square')); },
  do(what, k = 1) { if (!ac || ac.state !== 'running') return; const t = soon();
    if (what === 'paddle') { burst(900, 380, .42, .3, .7); burst(2200, 900, .2, .1, .8, 'bandpass', t + .32); }
    if (what === 'cast') { burst(700, 3000, .22, .5 * k, 1.4); for (let i = 0; i < 9; i++) burst(3800, 3600, .02, .22, 5, 'bandpass', t + .12 + i * .05); }
    if (what === 'plop') { tone(420, 130, .16, .22); burst(1300, 500, .3, .4, .8); }
    if (what === 'nibble') tone(300, 190, .07, .1);
    if (what === 'strike') { burst(1500, 350, .55, 1, .6); tone(220, 90, .25, .3); }
    if (what === 'good') { for (let i = 0; i < 8; i++) burst(3200 + i * 60, 3000, .022, .4, 6, 'bandpass', t + i * .032); tone(587, 587, .22, .1, 'triangle'); tone(880, 880, .3, .07, 'triangle', t + .07); }
    if (what === 'slip') { tone(170, 85, .28, .28, 'triangle'); burst(2600, 1400, .2, .22, 3); }
    if (what === 'splash') { burst(1800, 420, .8, 1, .5); burst(700, 260, .5, .6, .6); }
    if (what === 'snap') { burst(4200, 900, .09, 1, 1); tone(700, 110, .3, .2, 'triangle'); }
    if (what === 'land') [55, 62, 67, 71, 74, 79].forEach((n, i) => play(n, t + i * .07, .25, soundG));
    if (what === 'tap') burst(1800, 1200, .04, .3, 2);
    if (what === 'shutter') { burst(5200, 2600, .028, .7, 1.2); burst(3000, 1500, .04, .6, 1.5, 'bandpass', t + .075); tone(210, 120, .05, .12, 'triangle', t + .07); }
    if (what === 'focus') { tone(2350, 2350, .05, .05, 'sine', t); tone(2350, 2350, .05, .05, 'sine', t + .09); }
    if (what === 'dial') burst(2600, 2100, .018, .3, 4);
    if (what === 'latch') { burst(2100, 900, .035, .6, 2); tone(260, 170, .05, .16, 'triangle'); burst(1500, 700, .05, .5, 1.6, 'bandpass', t + .13); }
    if (what === 'tie') { burst(3400, 2600, .03, .35, 4); tone(990, 990, .12, .06, 'triangle', t + .03); }
    if (what === 'bump') tone(120, 60, .2, .3);
  },
};
