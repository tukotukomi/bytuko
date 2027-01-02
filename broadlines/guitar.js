// The guitar's controls: chords to strum and a neck to pick. This file only knows which pads are down.
// Each change goes out as one small message, { by, on, notes, strings }, which is all anyone else would need to hear you play, whichever tuning they use themselves.
const G = ['G', [43, 47, 50, 55, 59, 67]], C = ['C', [48, 52, 55, 60, 64]], D = ['D', [50, 57, 62, 66]], Em = ['Em', [40, 47, 52, 55, 59, 64]], Am = ['Am', [45, 52, 57, 60, 64]], Bm = ['Bm', [47, 54, 59, 62, 66]];
const keys = s => s.split(' ').map(k => k.length > 1 ? k : /\d/.test(k) ? 'Digit' + k : 'Key' + k), LABEL = { Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
const SHARP = '♯', NAMES = ['C', 'C' + SHARP, 'D', 'D' + SHARP, 'E', 'F', 'F' + SHARP, 'G', 'G' + SHARP, 'A', 'A' + SHARP, 'B'], IN_G = [0, 2, 4, 6, 7, 9, 11], ACROSS = 6;
const OPEN = [64, 59, 55, 50, 45, 40];                                // standard tuning, highest string first
export const TUNINGS = {
  // Everything in G, like the river's own song, so nothing you touch sounds wrong. Three strings of six, the highest on top.
  key: { chords: [G, C, D, Em, Am, Bm], chordKeys: keys('1 2 3 4 5 6'), neck: [67, 69, 71, 74, 76, 79, 55, 57, 59, 62, 64, 67, 43, 45, 47, 50, 52, 55], neckKeys: keys('Q W E R T Y A S D F G H Z X C V B N'), string: i => 4 - (i / ACROSS | 0) * 2 + (i % ACROSS > 2 ? 1 : 0) },
  // A real guitar: six strings, each open and then a half step per fret. On a keyboard the left hand has the low strings and the right hand the high ones, with no note missing in between.
  all: { chords: [C, D, ['E', [40, 47, 52, 56, 59, 64]], ['F', [41, 48, 53, 57, 60, 65]], G, ['A', [45, 52, 57, 61, 64]], ['B', [47, 54, 59, 63, 66]], Am, Bm, ['Dm', [50, 57, 62, 65]], Em, ['F' + SHARP + 'm', [42, 49, 54, 57, 61, 66]]], chordKeys: keys('1 2 3 4 5 6 7 8 9 0 Minus Equal'),
    neck: OPEN.flatMap(n => [0, 1, 2, 3, 4, 5].map(f => n + f)), neckKeys: [...keys('U I O P BracketLeft BracketRight J K L Semicolon Quote'), '', ...keys('M Comma Period Slash'), '', '', ...keys('Q W E R T Y A S D F G H Z X C V B N')], string: i => 5 - (i / ACROSS | 0) },
};
export const notesIn = t => [...t.neck, ...t.chords.flatMap(c => c[1])];
const PADS = [4, 2, 0, 3, 1, 5], PAD_NAMES = ['LB', 'X', 'A', 'Y', 'B', 'RB'];      // controller buttons, left to right as they sit in the hand

export function buildGuitarPads(chordBox, neckBox, send) {
  const held = new Map();                                           // what each finger, key or button is holding down
  let pads = [], rows = 0, row = 0, was = [], last = null, input = '';          // row: the line of six a controller plays, chords first
  function make(box, part, i, name, notes, strings, key, line) {
    const b = document.createElement('button'); b.className = 'pad' + (part === 'neck' && !IN_G.includes(notes[0] % 12) ? ' out' : ''); b.innerHTML = `<b>${name}</b><kbd></kbd>`; b.setAttribute('aria-label', part === 'chord' ? `${name} chord` : `${name}${notes[0] / 12 - 1 | 0}`);
    const p = { part, i, b, notes, strings, key, line }; b.onclick = e => { if (e.detail === 0) { press('tap', p); setTimeout(() => letGo('tap'), 350); } }; pads.push(p); box.append(b);
  }
  function tune(t) {
    letAll(); pads = []; chordBox.replaceChildren(); neckBox.replaceChildren(); const lines = t.chords.length / ACROSS;
    t.chords.forEach(([n, notes], i) => make(chordBox, 'chord', i, n, notes, [0, 1, 2, 3, 4, 5].slice(6 - notes.length), t.chordKeys[i], i / ACROSS | 0)); t.neck.forEach((n, i) => make(neckBox, 'neck', i, NAMES[n % 12], [n], [t.string(i)], t.neckKeys[i], lines + (i / ACROSS | 0)));
    rows = lines + t.neck.length / ACROSS; row = lines; last = pads.find(p => p.b.textContent === 'G' && p.part === 'chord'); using(input);
  }
  const under = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.pad'); return b && pads.find(p => p.b === b); };
  function press(by, p) { letGo(by); held.set(by, p); p.b.classList.remove('hit'); void p.b.offsetWidth; p.b.classList.add('held', 'hit'); if (p.part === 'chord') last = p; send({ by, on: true, notes: p.notes, strings: p.strings }); }
  function letGo(by) { const p = held.get(by); if (!p) return; held.delete(by); if (![...held.values()].includes(p)) p.b.classList.remove('held'); send({ by, on: false }); }
  function letAll() { for (const by of [...held.keys()]) letGo(by); }
  // The little labels show the keys or the controller buttons, whichever was used last. Fingers need none.
  function using(how) { input = how; for (const p of pads) { const on = how === 'pad' && p.line === row; p.b.lastChild.textContent = how === 'keys' ? LABEL[p.key] || p.key.replace(/Key|Digit/, '') : on ? PAD_NAMES[p.i % ACROSS] : ''; p.b.classList.toggle('live', on); } }
  for (const box of [chordBox, neckBox]) {
    box.addEventListener('pointerdown', e => { const p = under(e); if (!p || e.button > 0) return; e.preventDefault(); if (e.pointerType === 'touch' ? input : input === 'pad') using(e.pointerType === 'touch' ? '' : 'keys'); try { box.setPointerCapture(e.pointerId); } catch { /* lifted already */ } press('p' + e.pointerId, p); });
    box.addEventListener('pointermove', e => { const by = 'p' + e.pointerId, was = held.get(by); if (!was) return; if (e.pointerType === 'mouse' && !e.buttons) return letGo(by); const p = under(e); if (p && p !== was) press(by, p); });      // slide to run along the neck
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(t, e => letGo('p' + e.pointerId));
  }
  // A lift can go missing (a menu, another app, an unplugged controller), so these let go of everything
  for (const t of ['blur', 'pagehide', 'gamepaddisconnected']) addEventListener(t, letAll); document.addEventListener('visibilitychange', () => { if (document.hidden) letAll(); });
  return {
    letAll, using, tune,
    open(how, down = []) { was = down; using(how); },
    key(code) { const p = code === 'Space' ? last : pads.find(p => p.key === code); if (!p) return false; if (input !== 'keys') using('keys'); press('k' + code, p); return true; },
    keyUp(code) { letGo('k' + code); },
    controller(down, move) { if (move) { row = (row + move + rows) % rows; using('pad'); } PADS.forEach((n, col) => { const by = 'b' + n; if (down[n] && !was[n]) { if (input !== 'pad') using('pad'); press(by, pads.find(p => p.line === row && p.i % ACROSS === col)); } else if (!down[n]) letGo(by); }); was = down; },
    glow(name) { for (const p of pads) if (p.part === 'chord') p.b.classList.toggle('now', p.b.firstChild.textContent === name); },
  };
}
