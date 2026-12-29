// Racing with friends: the room (code, QR, link), the race, and the other Ollies on your river.
//
// Every device runs its own race on the same river, laid out from the same seed, and tells the
// others where its Ollie is about ten times a second. Pickups and hazards are each player's own.
// The leader (who made the room) picks the galaxy, starts the races, and can grow the slope they are raced on.
//   hi   { n: name, v: game version, ph: 'room' | 'race' | 'done' }     set  { g: galaxy, l: slope level }
//   go   { g, l, seed, who: [seats] }                                    end  { ly, e: energy } or { out: 1 }
//   s    where he is (see tell)
import * as THREE from 'three';
import * as M from './models.js';
import { t } from './lang.js';
import { WORLDS } from './worlds.js';
import { connect, newCode, showCode, readCode, RELAY } from './net.js';

const $ = id => document.getElementById(id), { sin, cos, abs, min, max, round, exp, PI } = Math, clamp = (x, a, b) => min(b, max(a, x)), ease = (k, dt) => 1 - exp(-k * dt);
export const SEAT = ['#ffb52e', '#45a9f5', '#ff6fa8', '#55cc6a'];     // each seat's colour, on his suit and everywhere he is named
const WAIT = 30;                                                     // seconds the leader has to wait for stragglers once home
const local = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };

export function makeParty(game) {
  const { scene, G, P } = game;
  let net = null, code = null, me = 0, lead = 0, status = '', pick = { g: 0, l: 1 }, race = null, note = '', others = new Map(), said = 0, was = null, home = 0;
  const party = {
    get open() { return !$('party').hidden; }, get on() { return !!net; }, get race() { return race; }, get seat() { return me; }, get code() { return code; }, get others() { return others; }, get status() { return status; }, get lead() { return lead; }, get pick() { return pick; },
    drop() { net?.drop(); }
  };
  const myName = () => (local.get('cs-name') || '').trim().slice(0, 12) || 'Ollie ' + (me || ''), nameOf = p => p === me ? myName() : others.get(p)?.name || 'Ollie ' + p, leading = () => me && lead === me;
  const hi = () => net.send({ t: 'hi', n: myName(), v: game.version, ph: race ? race.mine ? 'done' : 'race' : 'room' }), set = () => { if (leading()) net.send({ t: 'set', ...pick }); };

  // ---------- the room ----------
  function enter(c, join) {
    leave(true); code = c; note = ''; status = 'connecting'; local.set('cs-room', JSON.stringify({ code, at: Date.now() })); pick = { g: game.save.at, l: game.save.w[game.save.at].level };
    net = connect({ code, join, onMessage: hear, onStatus(s) {
      status = s; if (['none', 'full', 'replaced'].includes(s)) { const said = t({ none: 'noCode', full: 'fullRoom', replaced: 'replaced' }[s]); if (s !== 'replaced') local.set('cs-room', ''); const racing = !!race; leave(true); if (racing) game.toRoom(); show(); note = said; }
      draw();
    } }); draw();
  }
  function leave(quiet) { net?.close(); net = null; code = null; me = lead = 0; status = ''; race = null; for (const p of [...others.keys()]) gone(p); others.clear(); if (!quiet) local.set('cs-room', ''); game.wear(1); document.body.classList.remove('racing'); draw(); }
  function show() { $('party').hidden = false; document.body.classList.add('partying'); draw(); }
  function hide() { $('party').hidden = true; document.body.classList.remove('partying'); }
  function gone(p) { const o = others.get(p); if (!o) return; if (o.he) { scene.remove(o.he.root, o.tag); o.tag.material.map.dispose(); o.tag.material.dispose(); o.he.root.traverse(m => m.geometry?.dispose()); } o.mark?.remove(); others.delete(p); }
  const add = p => { if (p === me) return null; let o = others.get(p); if (!o) others.set(p, o = { p, name: '', ph: 'room' }); return o; };

  // Taking over the room: from now on the races are on your own slopes.
  const own = g => { pick = { g, l: game.save.w[g].level }; };
  function hear(msg) {
    const { p, m } = msg, sys = msg;
    if (sys.t === 'sys') {
      const led = leading(); lead = sys.lead || lead;
      if (sys.ev === 'welcome') { status = 'open'; me = sys.p; for (const q of [...others.keys()]) if (!sys.players.includes(q)) gone(q); sys.players.forEach(add); game.wear(me); hi(); set(); }
      else if (sys.ev === 'joined') { const o = add(sys.p); if (o) o.away = false; hi(); set(); }
      else if (sys.ev === 'left') { const o = others.get(sys.p); if (race?.who.includes(sys.p) && !race.ends[sys.p]) race.ends[sys.p] = { out: 1, name: nameOf(sys.p) }; if (o) gone(sys.p); }
      if (leading() && !led) { own(min(pick.g, game.save.open - 1)); set(); }
      draw(); return;
    }
    const o = add(p); if (!o || !m) return;
    if (m.t === 'hi') { o.name = String(m.n || '').slice(0, 12); o.ph = m.ph; o.old = m.v !== game.version; if (o.he) tag(o); if (m.ph === 'race' && race?.ends[p]?.out) delete race.ends[p]; draw(); }
    else if (m.t === 'set' && p === lead && WORLDS[m.g]) { pick = { g: m.g, l: clamp(m.l | 0, 1, WORLDS[m.g].levels.length) }; draw(); }
    else if (m.t === 'go' && p === lead && WORLDS[m.g] && Array.isArray(m.who)) begin(m);
    else if (m.t === 's' && Array.isArray(m.w)) { o.s = m; o.at = performance.now(); o.fresh = true; }
    else if (m.t === 'end') { o.ph = 'done'; if (race) { race.ends[p] = m.out ? { out: 1 } : { ly: m.ly | 0 }; board(); } draw(); }
  }

  // ---------- a race ----------
  function begin(m) {
    pick = { g: m.g, l: clamp(m.l | 0, 1, WORLDS[m.g].levels.length) };
    race = { ...pick, seed: m.seed | 0, who: m.who.filter(p => p >= 1 && p <= 4), ends: {}, mine: false }; home = 0; was = null;
    for (const o of others.values()) { o.s = null; o.ph = race.who.includes(o.p) ? 'race' : o.ph; }
    if (!race.who.includes(me)) race.who.push(me);
    hide(); document.body.classList.add('racing'); game.race(race); draw();
  }
  const racing = () => [...others.values()].filter(o => o.ph === 'race');
  const mayStart = () => leading() && others.size > 0 && (!racing().length || (home && performance.now() - home > WAIT * 1000));
  party.go = () => { if (!mayStart()) return; const m = { t: 'go', ...pick, seed: Math.random() * 1e9 | 0, who: [me, ...others.keys()] }; net.send(m); begin(m); };
  party.finish = ly => { if (!race || race.mine) return; race.mine = true; home = performance.now(); race.ends[me] = { ly }; net.send({ t: 'end', ly }); board(); setTimeout(board, WAIT * 1000 + 200); };
  party.toRoom = () => { if (race && !race.mine) net?.send({ t: 'end', out: 1 }); race = null; document.body.classList.remove('racing'); for (const o of others.values()) { o.s = null; if (o.he) o.he.root.visible = o.tag.visible = false; } if (net) { hi(); set(); } show(); };
  party.start = i => ({ u: (race.who.slice().sort().indexOf(me) - (race.who.length - 1) / 2) * 2.6 });

  // ---------- telling the others where he is ----------
  party.tell = (dt, p, he, pose, energy) => {
    if (!race || !net) return; const now = performance.now(), v = was && dt > 0.002 && abs(p.z - was.z) < 40 ? [(p.x - was.x) / dt, (p.y - was.y) / dt, (p.z - was.z) / dt] : [0, 0, 0];
    was = { x: p.x, y: p.y, z: p.z }; if (now - said < (G.mode === 'card' ? 500 : 95)) return; said = now;
    const c = x => round(x * 100), wrap = a => a - PI * 2 * round(a / PI / 2);
    net.send({ t: 's', k: G.mode === 'surf' ? 1 : G.mode === 'gulp' ? 0 : 2, w: [c(p.x), c(p.y), c(p.z)], v: v.map(c), d: [c(P.u), c(P.d)], g: G.mode === 'surf' && !P.air ? P.grind ? 2 : 1 : 0, r: [he.root.rotation.x, he.root.rotation.y, he.root.rotation.z, wrap(he.flip.rotation.x), he.flip.rotation.z, wrap(he.spin.rotation.y), he.body.rotation.y].map(c), a: pose.map(c), e: round(energy) });
  };

  // ---------- the other Ollies ----------
  function tag(o) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 384; c.height = 96; x.font = '700 50px Fredoka, "Noto Sans SC", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 15; x.strokeStyle = '#24123a'; x.strokeText(o.name || 'Ollie ' + o.p, 192, 48, 360); x.fillStyle = SEAT[o.p - 1]; x.fillText(o.name || 'Ollie ' + o.p, 192, 48, 360);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; if (o.tag) { o.tag.material.map.dispose(); o.tag.material.map = map; } else { o.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false })); o.tag.renderOrder = 5; o.tag.visible = false; scene.add(o.tag); }
  }
  const turn = (a, b, k) => { const d = (b - a) % (PI * 2); return a + (d > PI ? d - PI * 2 : d < -PI ? d + PI * 2 : d) * k; }, to = new THREE.Vector3();
  party.draw = (dt, camera, shadow) => {
    if (!race) return;
    for (const o of others.values()) {
      const s = o.s, show = !!s && s.k > 0 && race.who.includes(o.p); if (!o.he && s) { o.he = M.buildOllie(o.p, true); o.pose = s.a.map(a => a / 100); o.he.root.rotation.order = 'YXZ'; scene.add(o.he.root); tag(o); o.fresh = 'new'; }
      if (!o.he) continue; o.he.root.visible = show; o.tag.visible = false; if (!show) { o.snap = true; if (o.mark) o.mark.hidden = !s; continue; }
      const { root, flip, spin, body } = o.he, age = min(0.5, (performance.now() - o.at) / 1000 + 0.04), R = s.r, k = ease(15, dt);
      // where he should be by now: straight on from the last word of him, following the river if he's on it
      to.set((s.w[0] + s.v[0] * age) / 100, (s.w[1] + s.v[1] * age) / 100, (s.w[2] + s.v[2] * age) / 100);
      if (s.g === 1) { const d = -to.z; to.y = game.floorAt(to.x - M.curve(d), d); } else if (s.k === 1 && !s.g) to.y -= game.gravity * age * age / 2;
      if (o.snap || !o.pos) { o.pos = to.clone(); o.snap = false; } else { o.pos.x += s.v[0] / 100 * dt; o.pos.y += s.v[1] / 100 * dt; o.pos.z += s.v[2] / 100 * dt; o.pos.lerp(to, ease(9, dt)); }
      root.position.copy(o.pos); root.rotation.set(turn(root.rotation.x, R[0] / 100, k), turn(root.rotation.y, R[1] / 100, k), turn(root.rotation.z, R[2] / 100, k));
      const a = flip.rotation.x = turn(flip.rotation.x, R[3] / 100, k); flip.position.set(0, 0.52 - 0.52 * cos(a), -0.52 * sin(a)); flip.rotation.z = R[4] / 100; spin.rotation.y = turn(spin.rotation.y, R[5] / 100, k); body.rotation.y = turn(body.rotation.y, R[6] / 100, k);
      for (let i = 0; i < o.pose.length; i++) o.pose[i] += ((s.a[i] || 0) / 100 - o.pose[i]) * k; M.setPose(o.he, o.pose);
      const far = camera.position.distanceTo(o.pos); root.visible = far < 420 && far > 6.2; o.tag.visible = far < 260 && far > 5 && root.visible && G.mode !== 'card'; const z = clamp(far * 0.16, 1.9, 24); o.tag.scale.set(z, z / 4, 1); o.tag.position.copy(o.pos); o.tag.position.y += 2.9 + z * 0.12; o.tag.material.opacity = clamp((far - 5) / 4, 0, 1);
      if (s.k === 1 && far < 90) shadow(o.pos.x - M.curve(-o.pos.z), -o.pos.z, 3);
      if (!o.mark) { o.mark = document.createElement('i'); o.mark.className = 'rival'; o.mark.style.background = SEAT[o.p - 1]; $('bar').append(o.mark); } o.mark.hidden = false; o.mark.style.left = clamp((s.e || 0) / game.goal, 0, 1) * 100 + '%';
    }
  };

  // ---------- the cards ----------
  function row(p, right, cls) { const li = document.createElement('li'), i = document.createElement('i'), a = document.createElement('span'), b = document.createElement('b'); i.className = 'dot'; i.style.background = SEAT[p - 1]; a.textContent = nameOf(p) + (p === me ? ` (${t('you')})` : ''); b.textContent = right; if (cls) li.className = cls; li.append(i, a, b); return li; }
  function board() {
    if (!race) return; const ul = $('overR'), rank = p => { const e = race.ends[p]; return !e ? -1 : e.out ? -2 : e.ly; }, all = race.who.slice().sort((a, b) => rank(b) - rank(a) || a - b); ul.textContent = '';
    all.forEach((p, i) => { const e = race.ends[p]; if (!others.has(p) && p !== me && !e) return; const place = e && !e.out ? 1 + all.filter(q => rank(q) > rank(p)).length : 0; ul.append(row(p, !e ? t('surfing') : e.out ? t('leftRace') : `${e.ly} ${t('ly')}`, place === 1 && !all.some(q => rank(q) === -1) ? 'first' : '')); });
    $('oG').textContent = t(WORLDS[pick.g].name); $('oL').textContent = t('nextRace', t('slope', pick.l)); arrows('oPrev', 'oNext'); if (leading()) game.fillGrow('growB', pick.g);
    const b = $('again'); b.disabled = !mayStart(); b.firstChild.textContent = leading() ? t('raceAgain') : t('waitLead', nameOf(lead));
  }
  party.board = board;
  const arrows = (a, b) => { $(a).hidden = $(b).hidden = !leading(); $(a).disabled = pick.g <= 0; $(b).disabled = pick.g >= game.save.open - 1; };
  function draw() {
    document.body.classList.toggle('leading', !!leading()); if (race) board(); if (!party.open) return;
    $('pHome').hidden = !!net; $('pRoom').hidden = !net; $('pNote').textContent = note; if (!net) return;
    const live = status === 'open'; $('pCode').textContent = showCode(code); if ($('pQr').dataset.code !== code) qr();
    const ul = $('pList'); ul.textContent = ''; for (const p of [me, ...others.keys()].filter(Boolean).sort()) { const o = others.get(p); ul.append(row(p, p === lead ? '★' : o?.ph === 'race' ? t('surfing') : '')); }
    $('pG').textContent = t(WORLDS[pick.g].name); $('pL').textContent = t('slope', pick.l); arrows('pPrev', 'pNext'); $('growR').hidden = !leading(); if (leading()) game.fillGrow('growR', pick.g);
    $('pGo').hidden = !leading(); $('pGo').disabled = !live || !mayStart(); const old = [...others.values()].some(o => o.old);
    $('pSay').textContent = !live ? t(status === 'lost' ? 'lost' : 'connecting') : old ? t('oldV') : !others.size ? t('waitFriends') : racing().length ? t('raceOn') : leading() ? '' : t('waitLead', nameOf(lead));
  }
  const link = () => location.origin + location.pathname + (RELAY.startsWith('wss://cosmicollie') ? '' : `?debug&relay=${encodeURIComponent(RELAY)}`) + '#join=' + code;
  let lib = null; const loadQr = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = () => ok(window.qrcode); s.onerror = () => { lib = null; no(); }; document.head.append(s); });
  function qr() { const box = $('pQr'), c = code; box.dataset.code = c; box.textContent = ''; loadQr().then(make => { if (code !== c) return; const q = make(0, 'M'); q.addData(link()); q.make(); box.innerHTML = q.createSvgTag({ cellSize: 5, margin: 3, scalable: true }); }).catch(() => { box.dataset.code = ''; }); }
  const flash = (b, k) => { b.textContent = t('copied'); setTimeout(() => { b.textContent = t(k); }, 1500); }, copy = (s, b, k) => navigator.clipboard?.writeText(s).then(() => flash(b, k)).catch(() => {});
  const choose = k => { const g = pick.g + k; if (!leading() || g < 0 || g >= game.save.open) return; own(g); set(); draw(); };
  party.grown = g => { if (!leading() || g !== pick.g) return; own(g); set(); draw(); };
  const saveName = () => local.set('cs-name', $('pName').value.trim().slice(0, 12));

  $('friends').onclick = () => { $('friends').blur(); game.sound(); note = ''; show(); };
  $('pMake').onclick = () => { game.sound(); saveName(); enter(newCode(), false); };
  $('pJoin').onsubmit = e => { e.preventDefault(); game.sound(); saveName(); const c = readCode($('pType').value); if (!c) { note = t('badCode'); draw(); return; } $('pType').blur(); enter(c, true); };
  $('pType').oninput = () => { note = ''; $('pNote').textContent = ''; };
  $('pBack').onclick = () => { hide(); game.home(); }; $('pLeave').onclick = () => { leave(); note = ''; draw(); };
  $('pGo').onclick = () => { $('pGo').blur(); party.go(); }; for (const [id, k] of [['pPrev', -1], ['pNext', 1], ['oPrev', -1], ['oNext', 1]]) $(id).onclick = () => { $(id).blur(); choose(k); }; $('growR').querySelector('button').onclick = e => { e.currentTarget.blur(); game.grow(pick.g); };
  $('pCopy').onclick = () => copy(showCode(code), $('pCopy'), 'copyCode');
  $('pInvite').onclick = async () => { const url = link(); if (navigator.share) { try { await navigator.share({ title: 'Cosmic Ollie', text: t('inviteText', showCode(code)), url }); return; } catch (e) { if (e.name === 'AbortError') return; } } copy(url, $('pInvite'), 'invite'); };

  // An invite opened as a link fills the code in; one tap joins (and lets the sound start).
  function invited() {
    const c = readCode(/#join=([^&]+)/.exec(location.hash)?.[1]); if (!c) return false; history.replaceState(null, '', location.pathname + location.search);
    if (code === c) return true; if (race) game.toRoom(); leave(true); $('pType').value = showCode(c); show(); $('pApp').hidden = !(/iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone); $('pApp').textContent = t('homeNote', showCode(c)); return true;
  }
  addEventListener('hashchange', invited);
  $('pName').value = local.get('cs-name') || '';
  try { const r = JSON.parse(local.get('cs-room')); if (r && Date.now() - r.at < 18e5) $('pType').value = showCode(r.code); } catch { /* none */ }     // the last room, for half an hour
  party.invited = invited; party.redraw = draw;
  return party;
}
