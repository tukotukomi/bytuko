// Puts a game's saves from its old address away on this one: once, and only ever adding to
// what's already here. The link is #app=<name>&z=<saves>&q=<the game's ?query>&h=<its #hash>;
// saves are { key: string }, as JSON: 'd' + base64url of it deflated, or 'j' + base64url as is.
(() => {
  const KEYS = {
    fitmon: /^(fitmon[-.][\w-]+|tuko-sync-fitmon|tuko-stations)$/,
    highlands: /^(highlands\.[\w.-]+|tuko-sync-highlands)$/,
  };
  const at = new URLSearchParams(location.hash.slice(1)), app = at.get('app');
  if (!Object.hasOwn(KEYS, app)) return location.replace('../');
  history.replaceState(null, '', location.pathname);

  const get = k => localStorage.getItem(k), set = (k, v) => localStorage.setItem(k, v);
  const json = s => { try { const d = JSON.parse(s); return d && typeof d === 'object' ? d : null; } catch { return null; } };
  const list = x => Array.isArray(x) ? x : [];
  const join = (a, b, key) => { const have = new Set(a.map(key)); return a.concat(b.filter(x => x && !have.has(key(x)))); };

  async function unpack(z) {
    const bytes = Uint8Array.from(atob(z.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (z[0] !== 'd') return new TextDecoder().decode(bytes);
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }

  function fitmon(old) {
    const a = json(get('fitmon-save')), b = json(old['fitmon-save']);
    const used = a && (list(a.sets).length || list(a.sessions).length);
    if (used) {
      if (b) set('fitmon-save', JSON.stringify({ ...a, sets: join(list(a.sets), list(b.sets), x => x.id), sessions: join(list(a.sessions), list(b.sessions), x => x.t0) }));
      delete old['tuko-sync-fitmon'];   // it no longer matches what the account had
    } else if (b) set('fitmon-save', old['fitmon-save']);
    const s = json(get('tuko-stations')), t = json(old['tuko-stations']);
    if (s && t) set('tuko-stations', JSON.stringify({ ...s, list: join(list(s.list), list(t.list), x => x.url) }));
  }

  function highlands(old) {
    const pid = get('highlands.pid'), a = json(get('highlands.lastTable')), b = json(old['highlands.lastTable']);
    if (pid) delete old['tuko-sync-highlands'];
    const seats = { ...json(old['highlands.seats']) };
    if (b?.room && pid && !seats[b.room] && old['highlands.pid']) seats[b.room] = old['highlands.pid'];   // your seat there goes by the old id
    if (Object.keys(seats).length) set('highlands.seats', JSON.stringify({ ...seats, ...json(get('highlands.seats')) }));
    if (a && b && b.at > a.at) set('highlands.lastTable', old['highlands.lastTable']);
    for (const k of Object.keys(old)) if (/^highlands\.games(\.|$)/.test(k) && json(get(k)) && json(old[k])) set(k, JSON.stringify({ ...json(old[k]), ...json(get(k)) }));
  }

  (async () => {
    const MARK = app + (app === 'fitmon' ? '-moved' : '.moved');
    try {
      if (at.get('z') && !get(MARK)) {
        const old = json(await unpack(at.get('z'))) || {};
        for (const k of Object.keys(old)) if (!KEYS[app].test(k) || k === MARK || typeof old[k] !== 'string') delete old[k];
        (app === 'fitmon' ? fitmon : highlands)(old);
        for (const k of Object.keys(old)) if (get(k) === null) set(k, old[k]);
        set(MARK, '1');
      }
    } catch (e) { console.warn('moved', e); }   // not marked, so the old address can try again
    location.replace('../' + app + '/' + (at.get('q') || '') + (at.get('h') || ''));
  })();
})();
