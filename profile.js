// The profile in the top right corner: sign in with Google and see how far you've
// got in each game. It uses the account the games already share (see
// cosmicollie/tuko-account.js): one save per game at users/{uid}/apps/{game}.
// This page only ever READS those saves; the games are the ones that write them.
//
// Cosmic Ollie and Broad Lines live on this site too, so signing in or out here
// does the same in them. Farm Hop and Highlands have their own addresses, so each
// needs signing in to once.
//
// The picture is the account's own (Firebase keeps it with the sign-in, not in the
// database), so every game that shows your picture shows the one picked here. Google's
// photo is kept by Firebase as well, to go back to. The characters are in avatars/,
// drawn from Farm Hop's models and FitMon's sprites; saved pictures point at those files, so never rename one.
//
// To add a game: give it an entry in GAMES, keyed by its id in apps.js.

const SDK = "https://www.gstatic.com/firebasejs/10.12.2/"; // same version as the games
const SIGNED = "tuko-signed-in"; // shared with tuko-account.js: load Firebase straight away next time
const PLAYED = "tuko-played"; // the My Games list as last shown, for main.js to draw at once
const REOPEN = "tuko-profile-open"; // back from Google's page: show the profile again
const HERE = /^(www\.)?bytuko\.fun$/.test(location.hostname); // this site serves Firebase's sign-in helper itself (see /__/)
// Public by design: the database's rules do the protecting.
const FIREBASE = {
  apiKey: "AIzaSyDyj8JCrPoTyJ0aBVyftGmAp7RUD9-9UF8",
  authDomain: HERE ? location.hostname : "fun-by-tuko.firebaseapp.com",
  projectId: "fun-by-tuko",
  storageBucket: "fun-by-tuko.firebasestorage.app",
  messagingSenderId: "1017717662779",
  appId: "1:1017717662779:web:e0ca54e2c124b5c5dea81e"
};

// ---- what each game's save says ----
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const num = (n) => Math.max(0, Math.floor(Number(n) || 0));
const obj = (o) => (o && typeof o === "object" ? o : {});
const sum = (list) => list.reduce((a, b) => a + num(b), 0);
const count = (n, one, many = one + "s") => `${num(n).toLocaleString()} ${num(n) === 1 ? one : many}`;

const GALAXIES = ["Milky Shallows", "Coral Nebula", "Embers of Io", "Frostlight Drift", "Thunderforge"];
const FISH = {
  smallmouth: "Smallmouth Bass", largemouth: "Largemouth Bass", striper: "Striped Bass",
  rainbow: "Rainbow Trout", brown: "Brown Trout", brook: "Brook Trout",
  whitebass: "White Bass", crappie: "Black Crappie", bluegill: "Bluegill"
};
const BIRDS = 21, POND_MAX = 29; // broadlines/birds.js, farmhop/game.js

// Each returns { bar: { label, at, of }, stats: [...] }, or null when there's nothing yet.
const GAMES = {
  "farm-hop": {
    app: "farmhop",
    read(data) {
      const v = (k, d) => parse(data["bl-" + k], d);
      const owned = v("owned", []);
      return {
        bar: { label: "Fish Pond level", at: num(v("pond", 0)), of: POND_MAX },
        stats: [
          count(v("coins", 0), "sunflower"),
          count(1 + (Array.isArray(owned) ? owned.length : 0), "hopper"),
          count(Object.keys(obj(v("fish", {}))).length, "kind of fish", "kinds of fish"),
          "Best score " + num(v("top", 0)).toLocaleString()
        ]
      };
    }
  },
  "hearth-and-highlands": {
    app: "highlands", // keeps only your seat at the last table, not wins
    empty: "No table saved. Sign in there and your seat follows you between devices.",
    read(data) {
      const room = data.table && String(data.table.room || "").match(/([A-Z0-9]{3})([A-Z0-9]{3})$/);
      if (!room) return null;
      return { stats: [data.table.playing ? "Game in progress" : "Waiting at a table", `Table ${room[1]}-${room[2]}`] };
    }
  },
  "broad-lines": {
    app: "broadlines", here: true,
    read(data) {
      const s = obj(parse(data.save, {})), caught = obj(s.count), best = obj(s.best);
      const kinds = Object.keys(FISH).filter((k) => num(caught[k])).length;
      const birds = Object.keys(obj(s.birds)).length;
      const top = Object.keys(FISH).filter((k) => best[k]?.lb > 0).sort((a, b) => best[b].lb - best[a].lb)[0];
      return {
        bar: { label: "Fish and birds found", at: kinds + birds, of: Object.keys(FISH).length + BIRDS },
        stats: [
          "Day " + Math.max(1, num(s.day)),
          count(sum(Object.values(caught)), "fish landed", "fish landed"),
          `${birds} of ${BIRDS} birds`,
          top && `Biggest: ${Number(best[top].lb).toFixed(1)} lb ${FISH[top]}`
        ]
      };
    }
  },
  "cosmic-ollie": {
    app: "cosmicollie", here: true,
    read(data) {
      const s = obj(parse(data.save, {}));
      const open = Math.min(GALAXIES.length, Math.max(1, num(s.open)));
      const slopes = (Array.isArray(s.w) ? s.w : []).slice(0, open).map((w) => num(w?.level) || 1);
      return {
        bar: { label: "Galaxies reached", at: open, of: GALAXIES.length },
        stats: [
          GALAXIES[open - 1],
          count(s.runs, "run"),
          count(sum(Object.values(obj(s.tricks)).map((t) => t?.n)), "trick landed", "tricks landed"),
          slopes.length && `Slope ${slopes.length === 1 ? "level" : "levels"} ${slopes.join(" · ")}`
        ]
      };
    }
  },
  fitmon: {
    app: "fitmon",
    empty: "Sign in inside FitMon and your workouts show up here.",
    read(data) { // packed by pack() in FitMon's js/main.js; levels and streak as in its js/data.js
      if (Array.isArray(data.sessions)) return { stats: ["Open FitMon once to update this card"] }; // saved by the first FitMon
      const sets = (Array.isArray(data.s) ? data.s : []).map((r) => (Array.isArray(r) ? r : String(r).split(",")).map(Number));
      if (!sets.length) return null;
      const xp = sets.reduce((a, r) => a + 8 + (r[4] || 3) * 2, 0);
      const level = Math.floor(Math.sqrt(xp / 60)) + 1, from = (n) => (n - 1) * (n - 1) * 60;
      const days = new Set(sets.map((r) => r[0])); // days since 2000
      const sessions = new Set(sets.map((r) => (r[6] ? "s" + r[6] : "d" + r[0]))).size;
      const now = new Date();
      let day = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2000, 0, 1)) / 864e5), streak = 0;
      if (!days.has(day)) day--;
      while (days.has(day - streak)) streak++;
      return {
        bar: { label: "Level " + level, at: xp - from(level), of: from(level + 1) - from(level), unit: "XP" },
        stats: [
          count(sessions, "session"),
          count(sets.length, "set logged", "sets logged"),
          streak && `${streak}-day streak`,
          AVATARS[data.buddy] && "Training with " + AVATARS[data.buddy]
        ]
      };
    }
  }
};
// Games that don't save to the account.
const DEVICE_ONLY = ["fantasy-radio-companion"];

// ---- pictures: file name in avatars/ -> name ----
const AVATARS = {
  betty: "Betty Lou", axolotl: "Axolotl Princess", catstar: "Catstar", leafwish: "LeafWish", tuko: "Tuko", ollie: "Ollie",
  spider: "Spicy Spider", lyla: "Lyla", carla: "Carla", siracha: "Sir Racha", ribbit: "DJ Ribbit", moonbun: "Moonbun",
  captain: "Captain Awesome", pumpking: "Pumpking", santa: "Santa Claus", rudolph: "Comet", bunnycap: "Bunny Captain"
};
// FitMon's pixel versions of the same cast: avatars/fitmon-{id}.webp, drawn by its hoppers.js
const FITMON = ["tuko", "betty", "axolotl", "catstar", "leafwish", "spider", "lyla", "carla", "siracha", "ribbit", "moonbun", "captain", "pumpking"];
const PICTURES = new Set([...Object.keys(AVATARS), ...FITMON.map((id) => "fitmon-" + id)]);
const AVATAR_HOME = "https://bytuko.fun/avatars/"; // the full address, for the games on other sites
const avatarOf = (url) => { const id = url.startsWith(AVATAR_HOME) ? url.slice(AVATAR_HOME.length).replace(/\.webp$/, "") : ""; return PICTURES.has(id) ? id : ""; };

// ---- page ----
const $ = (id) => document.getElementById(id);
const APPS = window.APPS || [];
const sheet = $("profile"), button = $("profile-button");
let fb = null, loading = null, user = null, ready = false, busy = false, failed = "";
let saves = null; // app -> { data, at } | null (no save) | Error
let picking = false, pickFailed = false, picks = 0; // the picture picker: open, last save failed, newest pick
let asking = 0; // the newest load of the saves; an older one that comes in late is dropped

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } }
};

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function load() {
  return loading ||= (async () => {
    const [A, U, F] = await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map((f) => import(SDK + f)));
    const app = A.initializeApp(FIREBASE);
    fb = { U, F, auth: U.getAuth(app), db: F.getFirestore(app) };
    U.getRedirectResult(fb.auth).catch(signInFailed);
    U.onAuthStateChanged(fb.auth, (u) => {
      ready = true;
      user = u ? { uid: u.uid, name: u.displayName || "", email: u.email || "", photo: u.photoURL || "", google: u.providerData.find((p) => p.providerId === "google.com")?.photoURL || "" } : null;
      store.set(SIGNED, u ? true : null);
      saves = null; asking++;
      picking = false; pickFailed = false;
      if (u) { failed = ""; fetchSaves(); } else myGames();
      draw();
    });
  })().catch((e) => { loading = null; throw e; }); // offline, say: the next tap tries again
}

async function fetchSaves() {
  const turn = ++asking, uid = user.uid;
  const got = {};
  await Promise.all(Object.values(GAMES).map(async ({ app }) => {
    try {
      const snap = await fb.F.getDoc(fb.F.doc(fb.db, "users", uid, "apps", app));
      const d = snap.exists() ? snap.data() : null;
      got[app] = d && { data: obj(d.data), at: d.savedAt?.toMillis?.() || 0 };
    } catch (e) {
      console.warn("profile", app, e);
      got[app] = e instanceof Error ? e : new Error(String(e));
    }
  }));
  if (turn !== asking) return;
  saves = got;
  myGames();
  draw();
}

// The games with a save go up into My Games on the page, last saved first.
function myGames() {
  if (!user) { store.set(PLAYED, null); window.showGames?.(null); return; }
  if (!saves) return;
  const before = store.get(PLAYED), was = Array.isArray(before) ? before : [];
  const list = [];
  for (const [id, game] of Object.entries(GAMES)) {
    const got = saves[game.app];
    if (got instanceof Error) { const old = was.find((g) => g.id === id); if (old) list.push(old); continue; } // couldn't look: leave it where it was
    if (!got) continue;
    let seen = null;
    try { seen = game.read(got.data); } catch (e) { console.warn("profile", game.app, e); }
    const bar = seen?.bar;
    list.push({ id, at: got.at, line: bar ? (bar.unit ? bar.label : `${bar.label} ${Math.min(bar.at, bar.of)} of ${bar.of}`) : seen?.stats?.find(Boolean) || "" });
  }
  list.sort((a, b) => b.at - a.at);
  store.set(PLAYED, list);
  window.showGames?.(list);
}

function signInFailed(e) {
  if (e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request") return;
  console.warn("profile", e);
  failed = "Google sign-in didn't work just now. Please try again.";
  draw();
}

async function signIn() {
  busy = true; failed = ""; draw();
  try {
    if (!fb) await load(); // opening the profile has usually done this already, so the pop-up isn't late (browsers block late ones)
    const { U, auth } = fb, provider = new U.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const redirect = () => {
      store.set(SIGNED, true);
      try { sessionStorage.setItem(REOPEN, "1"); } catch { /* it just won't reopen by itself */ }
      return U.signInWithRedirect(auth, provider);
    };
    // From an iPhone Home Screen a pop-up would open in Safari, away from the app.
    if (navigator.standalone === true) await redirect();
    else {
      try { await U.signInWithPopup(auth, provider); }
      catch (e) {
        if (e.code !== "auth/popup-blocked" && e.code !== "auth/operation-not-supported-in-this-environment") throw e;
        await redirect();
      }
    }
  } catch (e) { signInFailed(e); }
  busy = false; draw();
}

function ago(at) {
  if (!at) return "";
  const s = (at - Date.now()) / 1000, f = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, len] of [["day", 86400], ["hour", 3600], ["minute", 60]]) if (Math.abs(s) >= len) return "Saved " + f.format(Math.round(s / len), unit);
  return "Saved just now";
}

function avatar(box, photo = user.photo) {
  box.textContent = "";
  const letter = () => { box.textContent = (user.name || user.email || "?").trim().charAt(0).toUpperCase(); };
  if (!photo) return letter();
  const img = el("img");
  img.alt = ""; img.referrerPolicy = "no-referrer";
  img.onerror = letter;
  const id = avatarOf(photo);
  img.src = id ? `avatars/${id}.webp` : photo;
  box.append(img);
}

// Shows at once, then saves; goes back to the old one if that fails.
async function pick(photo) {
  if (photo === user.photo) return;
  const turn = ++picks, who = user, was = fb.auth.currentUser.photoURL || "";
  who.photo = photo; pickFailed = false; draw();
  try { await fb.U.updateProfile(fb.auth.currentUser, { photoURL: photo }); }
  catch (e) {
    console.warn("profile picture", e);
    if (turn !== picks || who !== user) return;
    who.photo = was; pickFailed = true; draw();
  }
}

function drawPicker() {
  const face = $("profile-change"), box = $("profile-picker"), grid = $("profile-pictures");
  face.setAttribute("aria-expanded", picking);
  box.hidden = !picking;
  $("profile-pick-error").hidden = !pickFailed;
  if (!picking) { grid.textContent = ""; return; }
  if (!grid.children.length) {
    const group = (name) => grid.append(el("h4", null, name));
    const add = (photo, name, label = name) => {
      const b = el("button", "pick"), round = el("span", "face");
      b.type = "button"; b.dataset.photo = photo;
      b.setAttribute("aria-label", label);
      avatar(round, photo);
      b.append(round, el("span", "pick-name", name));
      b.addEventListener("click", () => pick(photo));
      grid.append(b);
    };
    add(user.google, user.google ? "Google photo" : "Initial");
    group("Farm Hop");
    for (const id in AVATARS) add(`${AVATAR_HOME}${id}.webp`, AVATARS[id]);
    group("FitMon");
    for (const id of FITMON) add(`${AVATAR_HOME}fitmon-${id}.webp`, AVATARS[id], `${AVATARS[id]}, FitMon`);
  }
  const mine = avatarOf(user.photo) ? user.photo : user.google; // an older copy of the Google photo is still the Google photo
  for (const b of grid.querySelectorAll(".pick")) b.setAttribute("aria-pressed", b.dataset.photo === mine);
}

function row(app, game) {
  const li = el("li", "game");
  li.style.setProperty("--accent", app.accent);
  const icon = el("img", "icon");
  icon.src = app.icon; icon.alt = "";
  const mid = el("div", "app-text");
  mid.append(el("h3", "name", app.name));
  const play = el("a", "get", app.action);
  play.href = app.url; play.target = "_blank"; play.rel = "noopener";
  play.setAttribute("aria-label", `${app.action} ${app.name}`);
  const body = el("div", "game-body");
  li.append(icon, mid, play, body);

  if (!saves) { mid.append(el("p", "sub", "Loading…")); return li; }
  const got = saves[game.app];
  if (got instanceof Error) { mid.append(el("p", "sub", "Couldn't load this one just now")); return li; }
  let seen = null;
  if (got) try { seen = game.read(got.data); } catch (e) { console.warn("profile", game.app, e); }
  if (!seen) {
    mid.append(el("p", "sub", "No progress yet"));
    body.append(el("p", "hint", game.empty || (game.here
      ? "Open the game once and your progress shows up here."
      : "Sign in inside the game and your progress shows up here.")));
    return li;
  }
  mid.append(el("p", "sub", ago(got.at)));
  if (seen.bar) {
    const { label, of } = seen.bar, at = Math.min(seen.bar.at, of);
    const top = el("div", "bar-label");
    top.append(el("span", null, label), el("span", null, `${at.toLocaleString()} of ${of.toLocaleString()}${seen.bar.unit ? " " + seen.bar.unit : ""}`));
    const bar = el("div", "bar"), fill = el("div");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-label", `${app.name}: ${label}`);
    bar.setAttribute("aria-valuemin", 0); bar.setAttribute("aria-valuemax", of); bar.setAttribute("aria-valuenow", at);
    fill.style.width = (at / of) * 100 + "%";
    bar.append(fill);
    body.append(top, bar);
  }
  const stats = el("ul", "stats");
  for (const s of seen.stats) if (s) stats.append(el("li", null, s));
  body.append(stats);
  return li;
}

function draw() {
  // The button in the corner.
  const waiting = !ready && !!store.get(SIGNED);
  button.classList.toggle("in", !!user);
  button.setAttribute("aria-busy", waiting);
  button.setAttribute("aria-label", user ? "Your profile" : "Sign in");
  $("profile-label").hidden = !!user;
  $("profile-pic").hidden = !user;
  if (user) avatar($("profile-pic"));

  // The sheet.
  $("profile-out").hidden = !!user;
  $("profile-in").hidden = !user;
  $("profile-error").hidden = !failed;
  $("profile-error").textContent = failed;
  $("profile-google").disabled = busy || waiting;
  if (!user) return;
  avatar($("profile-face"));
  drawPicker();
  $("profile-name").textContent = user.name || "Your Profile";
  $("profile-email").textContent = user.email;
  const list = $("profile-games");
  list.textContent = "";
  for (const app of APPS) if (GAMES[app.id]) list.append(row(app, GAMES[app.id]));
  const names = DEVICE_ONLY.map((id) => APPS.find((a) => a.id === id)?.name).filter(Boolean);
  $("profile-local").textContent = names.length ? `${names.join(" and ")} ${names.length === 1 ? "keeps its" : "keep their"} progress only on the device you play on.` : "";
}

function openProfile() {
  failed = ""; picking = false; pickFailed = false;
  load().catch((e) => console.warn("profile", e)); // ready for the tap on Google's button
  if (user) fetchSaves(); // anything played since
  draw();
  if (!sheet.open) sheet.showModal();
  sheet.querySelector(".sheet-inner").scrollTop = 0;
  document.documentElement.classList.add("locked");
}

button.addEventListener("click", openProfile);
$("profile-close").addEventListener("click", () => sheet.close());
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener("close", () => document.documentElement.classList.remove("locked"));
$("profile-change").addEventListener("click", () => { picking = !picking; pickFailed = false; drawPicker(); });
$("profile-done").addEventListener("click", () => { picking = false; drawPicker(); $("profile-change").focus(); });
$("profile-google").addEventListener("click", signIn);
$("profile-leave").addEventListener("click", () => fb.U.signOut(fb.auth).catch((e) => console.warn("profile", e)));
// Back from playing in another tab: show what changed.
document.addEventListener("visibilitychange", () => { if (!document.hidden && user) fetchSaves(); });

draw();
if (store.get(SIGNED)) load().catch((e) => { console.warn("profile", e); ready = true; draw(); });
try {
  if (sessionStorage.getItem(REOPEN)) { sessionStorage.removeItem(REOPEN); openProfile(); }
} catch { /* private window */ }
