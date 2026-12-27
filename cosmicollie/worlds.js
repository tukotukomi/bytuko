// The galaxies. Each has its own river (shape and colours), sky, slope levels, planets,
// hazards and song; everything else is shared. Numbers and colours only, no drawing here.
const { sin, cos } = Math;
export const WORLDS = [
  {
    name: 'galaxy', goal: 400, need: [0, 60, 170],                    // energy to warp (each galaxy asks for more than the last, and lies 2.5 light years further for every point of it), and energy before each size of planet can be collected
    // What each level of the slope offers, and what it costs in gold, pink and blue pickups. Each galaxy takes about 40% more runs to max than the one before.
    levels: [
      { len: 800, kind: 0, gap: 1.12 },
      { len: 950, kind: 1, gap: 1.08, cost: [30, 20, 20] },
      { len: 1100, kind: 1, gap: 0.98, cost: [40, 60, 40] },
      { len: 1300, kind: 2, gap: 0.96, cost: [70, 70, 100] },
      { len: 1500, kind: 2, gap: 0.88, cost: [150, 150, 150] }
    ],
    curve: d => 14 * sin(d * 0.009) + 8 * sin(d * 0.021 + 1) - 8 * sin(1),
    curveSlope: d => 0.126 * cos(d * 0.009) + 0.168 * cos(d * 0.021 + 1),
    swell: (u, d) => 1.1 * sin(d * 0.045) + 0.45 * sin(d * 0.11 + u * 0.12), side: 2.8,
    fog: 0x2b1f66, light: [0xcfc4ff, 0x6a3f9a, 0xfff0d8],
    river: { a: [0.15, 0.10, 0.50], b: [0.30, 0.17, 0.66], edge: [0.13, 0.38, 0.78], line: [0.50, 0.62, 1], swell: [0.05, 0.05, 0.13], web: 0 },
    rail: [0xff8a3d, 0xffc93c, 0xc6dc45, 0x55cc6a, 0x45a9f5, 0x9b6bff],
    sky: [[0, '#120e38'], [0.36, '#2a1c6c'], [0.5, '#4b2a86'], [0.6, '#2b1f66'], [1, '#0f0b30']],
    clouds: ['#ff5fa8', '#ff8a5c', '#5a7bff', '#35c7d6', '#b45cff'],
    far: [[2, 95, -330, 150, -640], [1, 60, 300, 90, -660], [0, 26, 90, 235, -700], [1, 34, -95, -60, -720]], farTint: 0xb6a4e6,
    ramp: 0x8fe3ff, next: { core: ['rgba(255,236,214,1)', 'rgba(255,150,130,.85)', 'rgba(40,200,200,.3)'], dots: ['#7ff5e0', '#ffb3a0', '#aef0ff', '#ffffff'] }
  },
  {
    name: 'galaxy2', goal: 450, need: [0, 65, 185], reef: true, hint: 'jelly',
    levels: [
      { len: 900, kind: 0, gap: 1.1 },
      { len: 1050, kind: 1, gap: 1.06, cost: [50, 50, 50] },
      { len: 1200, kind: 1, gap: 0.98, cost: [90, 90, 110] },
      { len: 1400, kind: 2, gap: 0.95, cost: [170, 190, 170] },
      { len: 1600, kind: 2, gap: 0.88, cost: [300, 300, 300] }
    ],
    curve: d => 20 * sin(d * 0.0075) + 10 * sin(d * 0.019 + 2) - 10 * sin(2),
    curveSlope: d => 0.15 * cos(d * 0.0075) + 0.19 * cos(d * 0.019 + 2),
    swell: (u, d) => 2.3 * sin(d * 0.032) + 0.5 * sin(d * 0.085 + u * 0.18), side: 3.3,
    fog: 0x1c6f8a, light: [0xd8fff6, 0x3f7f9a, 0xffe6cc],
    river: { a: [0.03, 0.27, 0.42], b: [0.03, 0.42, 0.50], edge: [0.98, 0.45, 0.40], line: [0.72, 1, 0.92], swell: [0.03, 0.10, 0.09], web: 1 },
    rail: [0xff7f6a, 0xfff1dc, 0xffb07a, 0xff8fb0, 0xfff1dc, 0x7fe3cf],
    sky: [[0, '#071d3d'], [0.3, '#0e4a70'], [0.45, '#2c8c9c'], [0.52, '#f79a86'], [0.58, '#1f7088'], [1, '#06233f']],
    clouds: ['#ff8f7a', '#ffc09a', '#3fd6c6', '#4aa8ff', '#ff7fb0'],
    far: [[2, 58, 330, 105, -650], [0, 24, 95, 265, -720], [1, 36, -395, 215, -640]], farTint: 0xa8dce0, whale: true,
    ramp: 0xffa58f, next: { core: ['rgba(255,250,210,1)', 'rgba(255,170,60,.85)', 'rgba(230,70,50,.32)'], dots: ['#ffd23d', '#ff8a4a', '#ffe9a0', '#ffffff'] }
  },
  {
    // Io: a moon that never stops erupting, with Jupiter filling its sky. Its gravity is low, so jumps are long.
    name: 'galaxy3', goal: 510, need: [0, 70, 200], io: true, hint: 'lava', grav: 13, spring: 10, air: 1.35,
    levels: [
      { len: 1000, kind: 0, gap: 1.1 },
      { len: 1150, kind: 1, gap: 1.05, cost: [80, 80, 80] },
      { len: 1300, kind: 1, gap: 0.98, cost: [140, 130, 160] },
      { len: 1500, kind: 2, gap: 0.94, cost: [240, 260, 230] },
      { len: 1700, kind: 2, gap: 0.87, cost: [420, 420, 420] }
    ],
    curve: d => 17 * sin(d * 0.0085) + 11 * sin(d * 0.017 + 4) - 11 * sin(4),
    curveSlope: d => 0.1445 * cos(d * 0.0085) + 0.187 * cos(d * 0.017 + 4),
    swell: (u, d) => 1.7 * sin(d * 0.038) + 0.6 * sin(d * 0.095 + u * 0.15), side: 3,
    fog: 0x8e3d2c, light: [0xffe2c4, 0xa04a3a, 0xfff0cf],
    river: { a: [0.06, 0.013, 0.055], b: [0.105, 0.02, 0.045], edge: [0.42, 0.075, 0.03], line: [1, 0.24, 0.03], swell: [0.03, 0.008, 0.006], web: 0, hot: 1 },
    rail: [0x4a2b45, 0xffb52e, 0x4a2b45, 0xff6a2b, 0x4a2b45, 0xffe27a], wake: [1, 0.86, 0.5],
    sky: [[0, '#0b0820'], [0.3, '#1d1036'], [0.42, '#43194a'], [0.5, '#a8452f'], [0.56, '#8e3d2c'], [1, '#3a1420']],
    clouds: ['#ff7a3c', '#c0407a', '#ffb347', '#7a3cff', '#ff5a5a'],
    far: [[0, 20, 250, 150, -690], [0, 11, 60, 250, -740]], farTint: 0xd8d4ee,
    ramp: 0xffc24a, next: { core: ['rgba(240,250,255,1)', 'rgba(140,200,255,.8)', 'rgba(120,110,255,.3)'], dots: ['#bfe6ff', '#c9b8ff', '#9affea', '#ffffff'] }
  },
  {
    // A frozen ocean under aurora light. The river is twice as wide, and its banks curl up into a half-pipe:
    // flat for `flat` metres either side of the middle, then part of a circle of radius `R` up to the lip.
    name: 'galaxy4', goal: 580, need: [0, 68, 190], ice: true, hint: 'ice', grav: 14, air: 1.2, half: 20, pipe: { flat: 10, R: 10.75 },
    levels: [
      { len: 1200, kind: 0, gap: 1.1 },
      { len: 1350, kind: 1, gap: 1.05, cost: [110, 110, 110] },
      { len: 1500, kind: 1, gap: 0.98, cost: [190, 180, 210] },
      { len: 1700, kind: 2, gap: 0.94, cost: [330, 350, 310] },
      { len: 1900, kind: 2, gap: 0.87, cost: [560, 560, 560] }
    ],
    curve: d => 18 * sin(d * 0.007) + 9 * sin(d * 0.015 + 3) - 9 * sin(3),
    curveSlope: d => 0.126 * cos(d * 0.007) + 0.135 * cos(d * 0.015 + 3),
    swell: (u, d) => 1.5 * sin(d * 0.034) + 0.35 * sin(d * 0.09 + u * 0.1), side: 0,
    fog: 0x4f93b8, light: [0xe4f6ff, 0x5a78b8, 0xfff2e4],
    river: { a: [0.05, 0.22, 0.44], b: [0.09, 0.36, 0.56], edge: [0.62, 0.84, 0.95], line: [0.85, 0.97, 1], swell: [0.03, 0.06, 0.07], web: 0, ice: 1 },
    rail: [0xffffff, 0x8fe3ff, 0xffffff, 0xb7a4ff, 0xffffff, 0x7ff0d0], wake: [1, 1, 1],
    sky: [[0, '#070a26'], [0.28, '#0f2350'], [0.42, '#1f5682'], [0.5, '#8accdc'], [0.55, '#4f93b8'], [1, '#173a63']],
    clouds: ['#4fe0b0', '#7a6bff', '#4fb0ff', '#b46bff', '#3fd6c6'],
    far: [[2, 40, 330, 175, -660], [0, 20, -120, 285, -720], [1, 34, -400, 120, -600]], farTint: 0xc4d4f0,
    ramp: 0xb9a6ff, next: { core: ['rgba(255,240,250,1)', 'rgba(255,80,130,.85)', 'rgba(120,130,190,.35)'], dots: ['#ff7fa8', '#c9d4f0', '#ff4f86', '#ffffff'] }
  },
  {
    // Heavy metal: a river of riveted steel through a storm, lit like a stage. Rails to grind on, some of them high up.
    name: 'galaxy5', goal: 680, need: [0, 85, 245], metal: true, hint: 'metal', grav: 15, air: 1.1, half: 12,
    levels: [
      { len: 1300, kind: 0, gap: 1.08 },
      { len: 1450, kind: 1, gap: 1.03, cost: [150, 150, 150] },
      { len: 1600, kind: 1, gap: 0.97, cost: [260, 250, 280] },
      { len: 1800, kind: 2, gap: 0.93, cost: [450, 470, 430] },
      { len: 2000, kind: 2, gap: 0.86, cost: [750, 750, 750] }
    ],
    curve: d => 19 * sin(d * 0.008) + 9 * sin(d * 0.018 + 5) - 9 * sin(5),
    curveSlope: d => 0.152 * cos(d * 0.008) + 0.162 * cos(d * 0.018 + 5),
    swell: (u, d) => 1.5 * sin(d * 0.036) + 0.3 * sin(d * 0.09), side: 3.2,
    fog: 0x4f2348, light: [0xf1e6ff, 0x6a3a6e, 0xffeedd],
    river: { a: [0.075, 0.085, 0.125], b: [0.15, 0.16, 0.225], edge: [0.30, 0.32, 0.42], line: [1, 0.10, 0.34], swell: [0.02, 0.02, 0.03], web: 0, metal: 1 },
    rail: [0xe8ecf8, 0x4a4362, 0xe8ecf8, 0xff3f6e, 0xe8ecf8, 0x4a4362], wake: [1, 0.55, 0.7],
    sky: [[0, '#07040f'], [0.28, '#190b26'], [0.42, '#481638'], [0.5, '#d23e62'], [0.55, '#4f2348'], [1, '#140a1c']],
    clouds: ['#ff3f6e', '#7a4cff', '#c22e5e', '#3a4a8a', '#ff7a5c'],
    far: [[1, 34, 300, 175, -680], [0, 17, -60, 270, -730]], farTint: 0xd0bcd8,
    ramp: 0xaeb8d4, next: { core: ['rgba(244,255,226,1)', 'rgba(130,232,150,.85)', 'rgba(60,170,220,.3)'], dots: ['#b6ffb0', '#8fe8ff', '#f4ffc9', '#ffffff'] }
  }
];
