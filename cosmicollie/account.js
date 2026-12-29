// Signing in with Google, to keep your progress in the account Tuko's games share (see tuko-account.js).
// The game always saves on the device first; this copies that save up, and brings it down on another device.
import { createAccount } from './tuko-account.js';
import { t } from './lang.js';

// These settings are public by design: Firestore's rules (firestore.rules) do the protecting.
const HERE = /^(www\.)?bytuko\.fun$/.test(location.hostname);        // this site serves Firebase's sign-in helper itself (see /__/)
const FIREBASE = {
  apiKey: 'AIzaSyDyj8JCrPoTyJ0aBVyftGmAp7RUD9-9UF8', appId: '1:1017717662779:web:e0ca54e2c124b5c5dea81e',
  authDomain: HERE ? location.hostname : 'fun-by-tuko.firebaseapp.com', messagingSenderId: '1017717662779', projectId: 'fun-by-tuko', storageBucket: 'fun-by-tuko.firebasestorage.app'
};
const $ = id => document.getElementById(id);
const parse = d => { try { return JSON.parse(d?.save) || {}; } catch { return {}; } };

// save: the game's save. hold: stop the game saving, as another save is about to take over. idle: is he between runs?
export function makeAccount({ save, hold, idle, galaxies }) {
  let open = false, failed = false, busy = false, asked = false, sure = false, taken = null, note = '';      // taken: the account's save, on its way in
  const acct = createAccount({
    app: 'cosmicollie', config: FIREBASE,
    read: () => ({ save: taken ?? JSON.stringify(save()) }),                  // as text, so every change inside it counts
    write(data) {                                                    // the account's save takes over: never in the middle of a run
      if (typeof data?.save !== 'string' || !Array.isArray(parse(data).w)) return;
      const go = () => { if (!idle()) { setTimeout(go, 500); return; } try { localStorage.setItem('cs-save', data.save); } catch { /* private window */ } location.reload(); };
      taken = data.save; hold(); go();
    },
    fresh: data => { const s = parse(data); return !(s.runs > 0); }
  });
  const sum = d => { const s = parse(d), w = Array.isArray(s.w) ? s.w : [], n = Math.min(galaxies, Math.max(1, s.open | 0)); return [t('acctSum', n), t('acctLv', w.slice(0, n).map(x => x?.level | 0).join(' · ')), t('acctRuns', s.runs | 0)].join('\n'); };
  function draw() {
    const s = acct.state, u = s.user, c = s.conflict, pic = $('acct').querySelector('img');
    $('acct').classList.toggle('in', !!u); pic.hidden = !u?.photo; if (u?.photo && pic.src !== u.photo) pic.src = u.photo; $('acct').querySelector('svg').style.display = u?.photo ? 'none' : '';
    if (c && !asked && idle() && !document.body.classList.contains('partying')) { asked = open = true; } if (!c) asked = false;
    $('account').hidden = !open; $('acctCard').hidden = !!c; $('acctPick').hidden = !c;
    if (c) { $('pickHere').lastElementChild.textContent = sum(c.device); $('pickThere').lastElementChild.textContent = sum(c.account); }
    $('acctP').hidden = !!u; $('acctP').textContent = t('acctP'); $('acctGo').hidden = !!u; $('acctGo').disabled = busy; $('acctOut').hidden = $('acctDel').hidden = !u; $('acctDel').textContent = t(sure ? 'acctSure' : 'acctDel'); $('acctWho').hidden = !u;
    if (u) { $('acctWho').children[0].textContent = u.name; $('acctWho').children[1].textContent = u.email; }
    $('acctNote').textContent = u ? t({ saved: 'acctOk', error: 'acctErr' }[s.status] || 'acctBusy') : failed ? t('acctNo') : note && t(note); $('acctNote').classList.toggle('bad', u ? s.status === 'error' : failed);
  }
  acct.on(() => draw());
  $('acct').onclick = () => { $('acct').blur(); open = true; failed = sure = false; note = ''; if (!acct.state.user) acct.prepare(); draw(); };      // Firebase is fetched now, so the next tap can open Google at once
  $('acctBack').onclick = () => { open = false; draw(); };
  $('acctGo').onclick = async () => { busy = true; failed = false; draw(); try { await acct.signIn(); } catch (e) { console.warn(e); failed = true; } busy = false; draw(); };
  $('acctOut').onclick = () => acct.signOut().then(draw, draw);
  $('acctDel').onclick = async () => {                               // two taps; only this game's online save goes, and the one on the device stays
    if (!sure) { sure = true; draw(); return; }
    sure = false; try { await acct.deleteSave(); note = 'acctGone'; } catch (e) { console.warn(e); note = ''; failed = true; } draw();
  };
  $('pickHere').onclick = () => { open = false; acct.keep('device'); draw(); };
  $('pickThere').onclick = () => { open = false; acct.keep('account'); draw(); };
  $('account').onclick = e => { if (e.target.id === 'account' && !acct.state.conflict) { open = false; draw(); } };
  return { draw, changed: () => acct.changed(), get open() { return open; }, state: acct.state };
}
