// Checks the room rules against a running relay: node test.mjs ws://127.0.0.1:8790
const base = process.argv[2] || 'ws://127.0.0.1:8790', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', code = () => Array.from({ length: 6 }, () => ABC[Math.random() * ABC.length | 0]).join('');
let bad = 0; const ok = (what, yes) => { console.log((yes ? 'ok   ' : 'FAIL ') + what); if (!yes) bad++; }, wait = ms => new Promise(r => setTimeout(r, ms));
const join = async (room, pid, q = '') => { const ws = new WebSocket(`${base}/room/cosmic-${room}?pid=${pid}${q}`), c = { ws, got: [], code: 0, say: m => ws.send(JSON.stringify(m)) }; ws.onmessage = e => { if (e.data !== 'pong') c.got.push(JSON.parse(e.data)); }; ws.onclose = e => { c.code = e.code; }; ws.onerror = () => {}; await wait(350); return c; };
const R = code(), sys = (c, ev) => c.got.filter(m => m.ev === ev).pop();
const none = await join(R, 'player-aaaa', '&join=1'); ok('no such room', sys(none, 'none') && none.code === 4004);
const a = await join(R, 'player-aaaa'); ok('maker takes seat 1 and leads', sys(a, 'welcome')?.p === 1 && sys(a, 'welcome').lead === 1);
const [b, c] = [await join(R, 'player-bbbb', '&join=1'), await join(R, 'player-cccc', '&join=1')], d = await join(R, 'player-dddd', '&join=1');
ok('four seats', [b, c, d].map(x => sys(x, 'welcome')?.p).join() === '2,3,4'); ok('others are told', sys(a, 'joined')?.p === 4);
const e = await join(R, 'player-eeee', '&join=1'); ok('a fifth is turned away', sys(e, 'full') && e.code === 4001);
b.say({ t: 's', x: 1 }); b.say({ t: 'go' }); a.say({ t: 'go', g: 1 }); b.ws.send('{"t":"s"},"p":4'); await wait(300);
ok('messages carry their seat', a.got.some(m => m.p === 2 && m.m?.x === 1) && c.got.some(m => m.p === 2 && m.m)); ok('not echoed back', !b.got.some(m => m.p === 2 && m.m));
ok('only the leader starts a race', !a.got.some(m => m.m?.t === 'go') && b.got.some(m => m.p === 1 && m.m?.t === 'go')); ok('broken messages are dropped', !a.got.some(m => m.p === 4 && m.m));
a.ws.close(); await wait(300); ok('leadership passes on', sys(b, 'left')?.p === 1 && sys(b, 'left').lead === 2);
const a2 = await join(R, 'player-aaaa', '&join=1'); ok('the maker gets seat and lead back', sys(a2, 'welcome')?.p === 1 && sys(a2, 'welcome').lead === 1);
const a3 = await join(R, 'player-aaaa', '&join=1'); ok('a second tab replaces the first', sys(a2, 'replaced') && sys(a3, 'welcome')?.p === 1); ok('without a false goodbye', b.got.filter(m => m.ev === 'left').length === 1);
[a3, b, c, d].forEach(x => x.ws.close()); await wait(300); const f = await join(R, 'player-ffff', '&join=1'); ok('an emptied room waits', sys(f, 'welcome')?.players.length === 1);
for (let i = 0; i < 60; i++) f.say({ t: 's' }); await wait(300); ok('flooding is cut off', f.code === 1008);
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
