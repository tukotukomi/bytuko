// Touch you can feel: vibration on phones that have it, rumble on game controllers. Also reads the controller.
// Each feeling: [phone pattern in ms, strong motor, weak motor, controller ms]
const FEEL = {
  paddle: [7, .0, .16, 90], bump: [30, .5, .2, 140], notch: [6, .0, .22, 35], cast: [[12, 30, 26], .25, .6, 190], plop: [12, .1, .3, 70],
  nibble: [14, .0, .4, 60], strike: [[70, 40, 110], 1, .8, 420], good: [[16, 24, 16], .35, .55, 130], slip: [55, .75, .1, 220], range: [6, .0, .2, 35],
  surge: [18, .3, .15, 160],  shutter: [[10, 40, 14], .35, .6, 90], focus: [7, .0, .3, 45], leap: [[20, 60, 20], .5, .5, 260], splash: [28, .55, .4, 200], snap: [130, 1, 1, 260], land: [[30, 60, 30, 60, 90], .6, .7, 520], tap: [5, .0, .12, 30], near: [10, .05, .3, 90],
};
let last = 0, was = [], live = false;
const pad = () => [...(navigator.getGamepads?.() || [])].find(p => p && p.connected);
export const feel = {
  on: true,
  do(what, k = 1) {
    if (!this.on || document.hidden) return; const [ms, strong, weak, len] = FEEL[what], now = performance.now();
    if (['range', 'surge', 'notch'].includes(what) && now - last < 90) return; last = now;          // little ones never cut a big one short
    if (live) { try { const p = pad(), v = p?.vibrationActuator; if (v?.playEffect) v.playEffect('dual-rumble', { startDelay: 0, duration: len, strongMagnitude: Math.min(1, strong * k), weakMagnitude: Math.min(1, weak * k) })?.catch?.(() => {}); else p?.hapticActuators?.[0]?.pulse?.(Math.min(1, Math.max(strong, weak) * k), len); } catch { /* no motor */ } }
    else try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); } catch { /* not allowed */ }
  },
  touch() { live = false; },                                        // back to fingers: feel it in the hand that's playing
  // sticks and freshly pressed buttons, or null with no controller
  read() {
    const p = pad(); if (!p) { was = []; return null; } const dead = v => Math.abs(v) < .16 ? 0 : v, b = p.buttons.map(q => q.pressed), hit = i => b[i] && !was[i];
    const [lx = 0, ly = 0, rx = 0, ry = 0] = p.axes, big = Math.hypot(rx, ry) > Math.hypot(lx, ly), r = { x: dead(lx), y: dead(ly), cx: big ? rx : lx, cy: big ? ry : ly, a: hit(0) || hit(7), b: hit(1), x3: hit(2), y3: hit(3), menu: hit(9), cam: hit(4), box: hit(5), rx: dead(rx), ry: dead(ry), up: hit(12), down: hit(13), left: hit(14), right: hit(15), gtr: hit(6), held: b, step: hit(12) || hit(14) ? -1 : hit(13) || hit(15) ? 1 : 0, go: b[12] ? 1 : b[13] ? -.35 : 0, turn: b[14] ? -1 : b[15] ? 1 : 0 };
    if (b.some(Boolean) || r.x || r.y || Math.hypot(r.cx, r.cy) > .3) live = true; was = b; return r;
  },
};
