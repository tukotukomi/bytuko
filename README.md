# fun by tuko

A small App Store–style showcase of my projects, live at **https://bytuko.fun**.

Plain HTML, CSS and JavaScript, no build step. GitHub Pages serves this repo's
`main` branch (see `CNAME`).

- `apps.js`: the featured apps (text, links, media). Edit this to add, remove or reorder.
- `main.js`: renders the cards and the detail sheet (`#app-id` links open one directly).
- `profile.js`: the profile in the top right corner. Signs in with the account the games share and shows each game's saved progress (read only). Games with a save also move up into My Games on the page (`showGames` in `main.js`); the rest stay below as More Games. Also the picture picker: the choice is saved as the account's own photo, so every game shows it.
- `avatars/`: the pictures to pick from, 256px. Never rename one: accounts point at them.
- `style.css`: look taken from the "fun by tuko" business card.

After changing CSS or JS, bump the `?v=` stamp on its link in `index.html` so
Safari doesn't keep running the old copy.
- `media/`: screenshots, clips and icons.
- `.claude/static-server.ps1`: local preview server.
- `cosmicollie/`: the game Cosmic Ollie, at bytuko.fun/cosmicollie (`ollie.js` is Ollie himself, copied into Farm Hop and Hearth & Highlands). `cosmicslope/` only forwards to it.
- `highlands/`: Hearth & Highlands, at bytuko.fun/highlands. Its game server is in `highlands/server/` (see the README there).
- `fitmon/`: FitMon, at bytuko.fun/fitmon (see its README).
- `moved/`: takes in saves sent over from the two games' old address, once, then opens the game.
- `broadlines/`: the fishing game Broad Lines, at bytuko.fun/broadlines. `river.js` is the three stretches of river (Carolina Shoals, Hickory Nut Gorge and Lake Lure; `?place=gorge` opens one directly) and their fishing spots, `fish.js` the fish, `ink.js` the outlines, `feel.js` vibration and game controllers, `tackle.js` the tackle box, its lures and how they are drawn, `birds.js` the birds, `camera.js` the lens and how pictures are scored, and the tuning numbers are at the top of `game.js`. Add `?debug` for test helpers. `tightlines/` only forwards to it. `tuko-account.js` is the Google sign-in and online save shared with Farm Hop (the original is in its `account/` folder).
- `__/`: Firebase's sign-in helper, so Google sign-in stays on bytuko.fun (see its README). `.nojekyll` lets GitHub Pages serve it.
- `cosmicollie/firestore.rules`: what the Firebase project shared by all the games needs published (every game must be in its list).
