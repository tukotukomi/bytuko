// The galaxies. Each has its own river (shape and colours), sky, slope levels, planets,
// hazards and song; everything else is shared. Numbers and colours only, no drawing here.
const { sin, cos } = Math;
export const WORLDS = [
  {
    name: 'galaxy', goal: 400, need: [0, 60, 170],                    // energy to warp, and energy before each size of planet can be collected
    // What each level of the slope offers, and what it costs in gold, pink and blue pickups.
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
      { len: 1050, kind: 1, gap: 1.06, cost: [40, 40, 40] },
      { len: 1200, kind: 1, gap: 0.98, cost: [70, 60, 90] },
      { len: 1400, kind: 2, gap: 0.95, cost: [110, 130, 110] },
      { len: 1600, kind: 2, gap: 0.88, cost: [200, 200, 200] }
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
    name: 'galaxy3', goal: 500, need: [0, 70, 200], io: true, hint: 'lava', grav: 13, spring: 10, air: 1.35,
    levels: [
      { len: 1000, kind: 0, gap: 1.1 },
      { len: 1150, kind: 1, gap: 1.05, cost: [50, 50, 50] },
      { len: 1300, kind: 1, gap: 0.98, cost: [90, 80, 110] },
      { len: 1500, kind: 2, gap: 0.94, cost: [150, 160, 140] },
      { len: 1700, kind: 2, gap: 0.87, cost: [240, 240, 240] }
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
  }
];
