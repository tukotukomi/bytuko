// The line to the relay, and room codes: the same kind Farm Hop and Hearth & Highlands use.
const params = new URLSearchParams(location.search), DEBUG = params.has('debug');
export const RELAY = (DEBUG && params.get('relay')) || 'wss://cosmicollie-relay.fractalize-studio.workers.dev';

// Six letters, shown as ABC-DEF. No I, L, O, 0 or 1, which are easy to mix up.
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map(n => ABC[n % ABC.length]).join('');
export const showCode = c => c.slice(0, 3) + '-' + c.slice(3);
// What someone typed, or null. Case, spaces and dashes don't matter.
export const readCode = s => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 && [...c].every(x => ABC.includes(x)) ? c : null; };

// One random id per device, so a phone that loses signal gets its own seat back.
function playerId() {
  const box = DEBUG ? sessionStorage : localStorage; let id = null;
  try { id = box.getItem('cs-pid'); } catch { /* private window */ }
  if (!id) { id = [...crypto.getRandomValues(new Uint8Array(12))].map(n => n.toString(16).padStart(2, '0')).join(''); try { box.setItem('cs-pid', id); } catch { /* private window */ } }
  return id;
}
export function connect({ code, join, onMessage, onStatus }) {
  let ws = null, ping = null, timer = null, tries = 0, closed = false; const pid = playerId();
  function open() {
    if (closed) return; clearTimeout(timer); onStatus(tries ? 'lost' : 'connecting');
    const sock = ws = new WebSocket(`${RELAY}/room/cosmic-${code}?pid=${pid}${join ? '&join=1' : ''}`);
    const over = s => { closed = true; clearInterval(ping); onStatus(s); sock.close(); };      // turned away, or the seat was taken up in another tab: no reconnecting
    sock.onopen = () => { tries = 0; join = true; clearInterval(ping); ping = setInterval(() => { if (sock.readyState === 1) sock.send('ping'); }, 25000); };
    sock.onmessage = e => { if (ws !== sock || e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (closed) return; if (m.t === 'sys' && ['none', 'full', 'replaced'].includes(m.ev)) over(m.ev); else onMessage(m); };
    sock.onclose = e => {
      if (ws !== sock) return; clearInterval(ping); if (closed) return;
      if ([4000, 4001, 4004].includes(e.code)) { over({ 4000: 'replaced', 4001: 'full', 4004: 'none' }[e.code]); return; }
      onStatus('lost'); timer = setTimeout(open, min(10000, 500 * 2 ** min(tries++, 5)));
    };
  }
  const { min } = Math, wake = () => { if (document.visibilityState === 'visible' && !closed && (!ws || ws.readyState > 1)) { tries = 0; open(); } };
  document.addEventListener('visibilitychange', wake); open();
  return { send(m) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }, close() { closed = true; clearTimeout(timer); clearInterval(ping); document.removeEventListener('visibilitychange', wake); ws?.close(); }, drop() { ws?.close(); } };
}
