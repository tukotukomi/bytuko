// The guitar's controls: six chords to strum and a short neck to pick. Everything is in G, like the river's own song, so nothing you touch sounds wrong.
// This file only knows which pads are down. Each change goes out as one small message, { by, part, i, on }, which is all anyone else would need to hear you play.
export const CHORDS = [['G', [43, 47, 50, 55, 59, 67]], ['C', [48, 52, 55, 60, 64]], ['D', [50, 57, 62, 66]], ['Em', [40, 47, 52, 55, 59, 64]], ['Am', [45, 52, 57, 60, 64]], ['Bm', [47, 54, 59, 62, 66]]];
export const NECK = [67, 69, 71, 74, 76, 79, 55, 57, 59, 62, 64, 67, 43, 45, 47, 50, 52, 55];          // three strings of six, the highest on top
const NAMES = ['G', 'A', 'B', 'D', 'E', 'G'], ACROSS = 6;
export const notesOf = e => e.part === 'chord' ? CHORDS[e.i][1] : [NECK[e.i]];
// Which of the six strings move, lowest first
export const stringsOf = e => e.part === 'chord' ? [0, 1, 2, 3, 4, 5].slice(6 - CHORDS[e.i][1].length) : [4 - (e.i / ACROSS | 0) * 2 + (e.i % ACROSS > 2 ? 1 : 0)];
const KEYS = { chord: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'], neck: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN'] };
const PADS = [4, 2, 0, 3, 1, 5], PAD_NAMES = ['LB', 'X', 'A', 'Y', 'B', 'RB'];      // controller buttons, left to right as they sit in the hand

export function buildGuitarPads(chordBox, neckBox, send) {
  const pads = [], held = new Map();                                 // held: what each finger, key or button is holding down
  const make = (box, part, i, name) => { const b = document.createElement('button'); b.className = 'pad'; b.innerHTML = `<b>${name}</b><kbd></kbd>`; b.setAttribute('aria-label', part === 'chord' ? `${name} chord` : `${name}, ${['high', 'middle', 'low'][i / ACROSS | 0]} string`); const p = { part, i, b }; b.onclick = e => { if (e.detail === 0) { press('tap', p); setTimeout(() => letGo('tap'), 350); } }; pads.push(p); box.append(b); };
  CHORDS.forEach(([n], i) => make(chordBox, 'chord', i, n)); NECK.forEach((_, i) => make(neckBox, 'neck', i, NAMES[i % ACROSS]));
  const find = (part, i) => pads.find(p => p.part === part && p.i === i), under = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.pad'); return b && pads.find(p => p.b === b); };
  let row = 2, was = [], last = find('chord', 0), input = '';        // row: 0 the chords, 1 to 3 the strings. The one a controller plays
  function press(by, p) { letGo(by); held.set(by, p); p.b.classList.remove('hit'); void p.b.offsetWidth; p.b.classList.add('held', 'hit'); if (p.part === 'chord') last = p; send({ by, part: p.part, i: p.i, on: true }); }
  function letGo(by) { const p = held.get(by); if (!p) return; held.delete(by); if (![...held.values()].includes(p)) p.b.classList.remove('held'); send({ by, part: p.part, i: p.i, on: false }); }
  const letAll = () => { for (const by of [...held.keys()]) letGo(by); };
  // The little labels show the keys or the controller buttons, whichever was used last. Fingers need none.
  function using(how) { input = how; for (const p of pads) { const r = p.part === 'chord' ? 0 : 1 + (p.i / ACROSS | 0), on = how === 'pad' && r === row; p.b.lastChild.textContent = how === 'keys' ? KEYS[p.part][p.i].replace(/Key|Digit/, '') : on ? PAD_NAMES[p.i % ACROSS] : ''; p.b.classList.toggle('live', on); } }
  for (const box of [chordBox, neckBox]) {
    box.addEventListener('pointerdown', e => { const p = under(e); if (!p || e.button > 0) return; e.preventDefault(); if (e.pointerType === 'touch' ? input : input === 'pad') using(e.pointerType === 'touch' ? '' : 'keys'); try { box.setPointerCapture(e.pointerId); } catch { /* lifted already */ } press('p' + e.pointerId, p); });
    box.addEventListener('pointermove', e => { const by = 'p' + e.pointerId, was = held.get(by); if (!was) return; if (e.pointerType === 'mouse' && !e.buttons) return letGo(by); const p = under(e); if (p && p !== was) press(by, p); });      // slide to run along the neck
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(t, e => letGo('p' + e.pointerId));
  }
  // A lift can go missing (a menu, another app, an unplugged controller), so these let go of everything
  for (const t of ['blur', 'pagehide', 'gamepaddisconnected']) addEventListener(t, letAll); document.addEventListener('visibilitychange', () => { if (document.hidden) letAll(); });
  return {
    letAll, using,
    open(how, down = []) { was = down; using(how); },
    key(code) { const p = code === 'Space' ? last : pads.find(p => KEYS[p.part][p.i] === code); if (!p) return false; if (input !== 'keys') using('keys'); press('k' + code, p); return true; },
    keyUp(code) { letGo('k' + code); },
    controller(down, move) { if (move) { row = (row + move + 4) % 4; using('pad'); } PADS.forEach((n, col) => { const by = 'b' + n; if (down[n] && !was[n]) { if (input !== 'pad') using('pad'); press(by, row ? find('neck', (row - 1) * ACROSS + col) : find('chord', col)); } else if (!down[n]) letGo(by); }); was = down; },
    glow(name) { CHORDS.forEach(([n], i) => pads[i].b.classList.toggle('now', n === name)); },
  };
}
