// The river, the reel and a slow guitar, all made in the browser. Nothing plays until the first touch.
let ac, out, musicG, soundG, water, reelT = 0, birdT = 3, step = 0, next = 0, strings = {};
const on = { music: true, sound: true };
const hz = n => 440 * 2 ** ((n - 69) / 12), rnd = Math.random;
function pluck(n) {                                                          // a plucked string: a burst of noise, going round and round
  if (strings[n]) return strings[n];
  const sr = ac.sampleRate, N = Math.round(sr / hz(n)), len = Math.round(sr * 2.6), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0); let lp = 0;
  for (let i = 0; i < N; i++) { lp += (rnd() * 2 - 1 - lp) * .42; d[i] = lp; } for (let i = N; i < len; i++) d[i] = (d[i - N] * .5 + d[i - N + (i > N ? -1 : 0)] * .5) * .9962;
  for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000; return strings[n] = b;
}
function noiseBuf(s) { const b = ac.createBuffer(1, ac.sampleRate * s, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .96 + (rnd() * 2 - 1) * .2; d[i] = l; } return b; }
let nb;
function burst(f0, f1, len, vol, q = 1, type = 'bandpass', t = ac.currentTime) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.03, len * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(soundG); s.start(t, rnd()); s.stop(t + len + .05); }
function tone(f0, f1, len, vol, type = 'sine', t = ac.currentTime) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(soundG); o.start(t); o.stop(t + len + .05); }
// Sixteen bars in G, thumb on the bass and a slow tune over it.
const CH = [[43, 55, 59, 62], [43, 55, 59, 62], [48, 55, 60, 64], [43, 55, 59, 62], [40, 55, 59, 64], [40, 55, 59, 64], [50, 57, 62, 66], [50, 57, 60, 66], [43, 55, 59, 62], [47, 54, 59, 62], [48, 55, 60, 64], [48, 55, 60, 64], [43, 55, 59, 62], [50, 57, 60, 66], [43, 55, 59, 62], [43, 55, 59, 62]];
const TUNE = { 0: 71, 3: 74, 6: 71, 8: 69, 11: 67, 16: 72, 19: 71, 22: 69, 24: 67, 32: 67, 35: 71, 38: 74, 40: 76, 44: 74, 48: 74, 52: 69, 56: 72, 60: 69, 64: 71, 67: 74, 70: 79, 72: 78, 75: 74, 80: 76, 84: 72, 88: 67, 91: 69, 96: 71, 100: 67, 104: 69, 107: 66, 112: 67 };
function play(n, t, v) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = pluck(n); g.gain.value = v; s.connect(g).connect(musicG); s.start(t); }
function band() {
  while (next < ac.currentTime + .25) { const bar = CH[(step >> 3) % 16], e = step % 8, rest = Math.floor(step / 128) % 2; const t = next + (rnd() * .012);
    if (e === 0) play(bar[0], t, .34); if (e === 4) play(bar[1], t, .2); if (e === 2 || e === 6) play(bar[2], t, .13); if (e === 3 || e === 7) play(bar[3], t, .12);
    const m = TUNE[step % 128]; if (m && !rest) play(m, t, .26); step++; next += .29; }
}
export const audio = {
  on,
  wake() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .85; out.connect(ac.destination); musicG = ac.createGain(); const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; musicG.connect(lp).connect(out); soundG = ac.createGain(); soundG.connect(out); nb = noiseBuf(3); water = ac.createGain(); water.gain.value = .1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .4; s.connect(f).connect(water).connect(soundG); s.start(); next = ac.currentTime + 1; this.apply(); } if (ac.state !== 'running') ac.resume(); } catch { ac = null; } },
  apply() { if (!ac) return; musicG.gain.setTargetAtTime(on.music ? .5 : 0, ac.currentTime, .1); soundG.gain.setTargetAtTime(on.sound ? 1 : 0, ac.currentTime, .1); },
  hush(h) { if (ac) h ? ac.suspend() : ac.resume(); },
  tick(dt, rough, speed) { if (!ac || ac.state !== 'running') return; if (next < ac.currentTime - .5) next = ac.currentTime + .1; band(); water.gain.setTargetAtTime(.07 + rough * .5 + speed * .012, ac.currentTime, .4); if ((birdT -= dt) < 0) { birdT = 3 + rnd() * 9; const b = 2300 + rnd() * 1700, n = 2 + Math.floor(rnd() * 4), v = .012 + rnd() * .02; for (let i = 0; i < n; i++) tone(b * (1 + rnd() * .1), b * (.8 + rnd() * .5), .09 + rnd() * .1, v, 'sine', ac.currentTime + i * .17); } },
  do(what, k = 1) { if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
    if (what === 'paddle') { burst(900, 380, .42, .3, .7); burst(2200, 900, .2, .1, .8, 'bandpass', t + .32); }
    if (what === 'cast') { burst(700, 3000, .22, .5 * k, 1.4); for (let i = 0; i < 9; i++) burst(3800, 3600, .02, .22, 5, 'bandpass', t + .12 + i * .05); }
    if (what === 'plop') { tone(420, 130, .16, .22); burst(1300, 500, .3, .4, .8); }
    if (what === 'nibble') tone(300, 190, .07, .1);
    if (what === 'strike') { burst(1500, 350, .55, 1, .6); tone(220, 90, .25, .3); }
    if (what === 'good') { for (let i = 0; i < 8; i++) burst(3200 + i * 60, 3000, .022, .4, 6, 'bandpass', t + i * .032); tone(587, 587, .22, .1, 'triangle'); tone(880, 880, .3, .07, 'triangle', t + .07); }
    if (what === 'slip') { tone(170, 85, .28, .28, 'triangle'); burst(2600, 1400, .2, .22, 3); }
    if (what === 'splash') { burst(1800, 420, .8, 1, .5); burst(700, 260, .5, .6, .6); }
    if (what === 'snap') { burst(4200, 900, .09, 1, 1); tone(700, 110, .3, .2, 'triangle'); }
    if (what === 'land' && on.sound) [55, 62, 67, 71, 74, 79].forEach((n, i) => play(n, t + i * .07, .5));
    if (what === 'tap') burst(1800, 1200, .04, .3, 2);
    if (what === 'bump') tone(120, 60, .2, .3);
  },
};
