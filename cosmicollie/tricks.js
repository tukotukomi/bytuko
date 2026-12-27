// The tricks Ollie can do, one entry each. Ids are 'trick-' and the name in English
// ('trick-front-flip', 'trick-back-flip'), used the same way in saves, quests, sounds and lang.js.
//   free    known from the start (others are kept in save.tricks once they are unlocked)
//   charge  seconds of holding for full power
//   air, ramp, jelly   upward speed it gives off flat river, a ramp's lip and a jelly: [tap, full power]
//   pipe    the same, off the lip of a half-pipe
//   rail    the same, off a rail he is grinding
//   galaxy  known once this galaxy is open
//   swipe   the way to swipe, twice, in the air: 1 up, -1 down, 2 right, -2 left
//   spin    turns flat, like a top. These are easy: they can't end in a wipeout
//   turn    seconds one full rotation takes
//   pay     energy for each one landed
//   per     and one more energy for this many metres of rail. Coming down on a rail is all it takes; each
//           further rail reached without touching the river multiplies the pay
export const TRICKS = {
  'trick-ollie': { free: true, charge: 1, air: [6.5, 12.5], ramp: [3, 8], jelly: [2.5, 8], pipe: [2, 6.5], rail: [2.5, 7] },
  'trick-front-flip': { free: true, swipe: 1, turn: 0.7, pay: 8 },
  'trick-back-flip': { free: true, swipe: -1, turn: 0.7, pay: 8 },
  'trick-left-360': { galaxy: 3, swipe: -2, spin: true, turn: 0.55, pay: 5 },
  'trick-right-360': { galaxy: 3, swipe: 2, spin: true, turn: 0.55, pay: 5 },
  'trick-grind': { galaxy: 5, pay: 2, per: 10 },
};
// How much of a rotation counts as landed, and how little counts as not having started.
export const CLEAN = 0.85, BARELY = 0.06;
