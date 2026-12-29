// The featured apps. Order here is the order on the page; the first one
// gets the big hero card. Card text stays short on purpose: anything
// longer belongs in `about`, which only shows in the detail sheet.
// `focus` (optional) is the CSS object-position used when a tall card
// crops a wide screenshot. `wide: true` makes a card span the full row
// like the first one. `video` is a short muted loop that plays while the card
// is on screen; `image` is its first frame, shown until then.
window.APPS = [
  {
    id: "farm-hop",
    name: "Betty Lou's Farm Hop",
    tagline: "Hop, pick, grow.",
    eyebrow: "Game of the day",
    category: "Game",
    url: "https://farmhop.fun",
    domain: "farmhop.fun",
    action: "Play",
    icon: "media/farmhop-icon.png",
    image: "media/farmhop.jpg?v=2",
    video: "media/farmhop.mp4",
    focus: "56% 50%", // Betty Lou, mid-hop
    accent: "#7ccf3a",
    facts: ["Free", "Browser + phone", "EN · ES · 中文"],
    about: [
      "Help Betty Lou and friends hop across farm roads, pastures and creeks before the sun sets.",
      "Pick sunflowers on the way, then spend them growing the farm and the Fish Pond back home. Friends can join a Co-Op Hop or jam along from their phones."
    ]
  },
  {
    id: "hearth-and-highlands",
    name: "Hearth & Highlands",
    tagline: "Build, trade and settle the Isles.",
    eyebrow: "New game",
    category: "Board game",
    url: "https://tuckermills.com/highlands/",
    domain: "tuckermills.com/highlands",
    action: "Play",
    icon: "media/highlands-icon.png",
    image: "media/highlands.jpg?v=2",
    video: "media/highlands.mp4",
    focus: "44% 50%", // the middle of the island
    wide: true,
    accent: "#d9b44a",
    facts: ["Free", "2–4 players", "Phones + TV"],
    about: [
      "A hex-island trading and building game set in the Highlands and the Isles. Gather timber, turf, wool, oats and stone, then build crofts and roads and trade with friends.",
      "Everyone plays on their own phone, or put the board on a TV and use phones as your hands. Pick a Farm Hop character, wear your own tartan, and play to an original pipe tune."
    ]
  },
  {
    id: "broad-lines",
    name: "Broad Lines",
    tagline: "Bass fishing by canoe.",
    eyebrow: "Fishing",
    category: "Game",
    url: "https://bytuko.fun/broadlines/",
    domain: "bytuko.fun/broadlines",
    action: "Play",
    icon: "broadlines/icon-192.png?v=15",
    image: "media/broadlines.jpg?v=2",
    video: "media/broadlines.mp4",
    focus: "56% 50%", // the canoe and the jumping fish
    accent: "#dba63c",
    facts: ["Free", "Browser + phone", "Fishing + birds"],
    about: [
      "Paddle a canoe on three stretches of the Broad River, from trout water in Hickory Nut Gorge and Lake Lure in the North Carolina mountains to the warm shoals of South Carolina. Catch nine kinds of fish and photograph 21 birds.",
      "Pick from a tackle box of hand-drawn lures and live bait that grows as you land fish. When the fishing is slow, take out the camera and photograph the river's birds."
    ]
  },
  {
    id: "cosmic-ollie",
    name: "Cosmic Ollie",
    tagline: "Surf a river of starlight.",
    eyebrow: "Space surfing",
    category: "Game",
    url: "https://bytuko.fun/cosmicollie/",
    domain: "bytuko.fun/cosmicollie",
    action: "Play",
    icon: "cosmicollie/icon-192.png",
    image: "media/cosmicollie.jpg?v=2",
    video: "media/cosmicollie.mp4",
    accent: "#ff8a3d",
    facts: ["Free", "1–4 players", "Browser + phone", "EN · ES · 中文"],
    about: [
      "Surf through five galaxies with Ollie the hippie astronaut. Gather stars and little planets for energy, then ollie off the end of the river and warp to the next one.",
      "Learn flips, spins and rail grinds along the way, or make a room and race up to three friends down the same river."
    ]
  },
  {
    id: "fractalize-studio",
    name: "Fractalize Studio",
    tagline: "Photos that move to music.",
    eyebrow: "Creative tool",
    category: "Music & visuals",
    url: "https://fractalize.studio",
    domain: "fractalize.studio",
    action: "Open",
    icon: "media/fractalize-icon.svg",
    image: "media/fractalize.jpg",
    video: "media/fractalize.mp4",
    accent: "#c8f5dc",
    facts: ["Free", "Browser", "WebGL"],
    about: [
      "Turn any photo into a living fractal that moves with your music, drawn live in WebGL from the photo's own colors.",
      "Use one of my film photographs or your own (uploads never leave your device). Control it from your phone with a QR code."
    ]
  },
  {
    id: "blue-marble-forecast",
    name: "Blue Marble Forecast",
    tagline: "The weather, on a spinning globe.",
    eyebrow: "Weather",
    category: "Weather",
    url: "https://bluemarbleforecast.com",
    domain: "bluemarbleforecast.com",
    action: "Open",
    icon: "media/bluemarble-icon.png",
    image: "media/bluemarble.jpg?v=2",
    video: "media/bluemarble.mp4",
    focus: "50% 50%", // the globe
    accent: "#3a8dde",
    facts: ["Free", "Browser + phone", "EN · ES · 中文"],
    about: [
      "A modern remake of the Wii's Forecast Channel, built around NASA's Blue Marble with real-time day, night and rainfall.",
      "Current conditions, 5-day, regional map, UV index, laundry check and your saved places, all from free public NOAA and NASA data."
    ]
  },
  {
    id: "sharkwork-submarine",
    name: "Sharkwork Submarine",
    tagline: "Dive to the beat of AQUAZEN.",
    eyebrow: "Arcade",
    category: "Game",
    url: "https://sharkworksubmarine.com",
    domain: "sharkworksubmarine.com",
    action: "Play",
    icon: "media/sharkwork-icon.svg",
    image: "media/sharkwork.jpg",
    focus: "38% 50%", // keep the submarine in frame
    video: "media/sharkwork.mp4",
    accent: "#ffd21f",
    facts: ["Free", "Computer browser", "Made in Unity"],
    about: [
      "A little submarine arcade game inspired by Sharkwork's album AQUAZEN, with each level built around a song handcrafted from live loops.",
      "Made in Unity with as little AI as possible, to learn the engine hands-on."
    ],
    links: [
      { label: "AQUAZEN on Bandcamp", url: "https://sharkwork.bandcamp.com/album/aquazen" },
      { label: "Sharkwork on Spotify", url: "https://open.spotify.com/artist/58Qvc4xDrmDAD7V8rKqWRW" }
    ]
  },
  {
    id: "fantasy-radio-companion",
    name: "Fantasy Radio Companion",
    tagline: "An adventure that runs on music.",
    eyebrow: "Idle RPG",
    category: "Music & games",
    url: "https://fantasyradiocompanion.com",
    domain: "fantasyradiocompanion.com",
    action: "Play",
    icon: "media/radio-icon.png",
    image: "media/radio.jpg?v=2",
    video: "media/radio.mp4",
    focus: "62% 100%", // the fight
    accent: "#f0a04b",
    facts: ["Free", "Browser + phone", "EN · ES · 中文"],
    about: [
      "A pixel-art idle RPG: tune in to an internet radio station and your party adventures for as long as the music plays.",
      "Days and seasons pass, new heroes join at the tavern and monsters wander in to be fought. Every station has a Support button for the people keeping the music on."
    ]
  }
];
