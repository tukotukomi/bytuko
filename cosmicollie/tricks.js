// The tricks Ollie can do, one entry each. Ids are 'trick-' and the name in English
// ('trick-front-flip', 'trick-back-flip'), used the same way in saves, quests, sounds and lang.js.
//   free    known from the start (others are kept in save.tricks once they are unlocked)
//   charge  seconds of holding for full power
//   air, ramp, jelly   upward speed it gives off flat river, a ramp's lip and a jelly: [tap, full power]
//   swipe   the way to swipe, twice, in the air: 1 up, -1 down
//   turn    seconds one full rotation takes
//   pay     energy for each one landed
export const TRICKS = {
  'trick-ollie': { free: true, charge: 1, air: [6.5, 12.5], ramp: [3, 8], jelly: [2.5, 8] },
  'trick-front-flip': { free: true, swipe: 1, turn: 0.7, pay: 8 },
  'trick-back-flip': { free: true, swipe: -1, turn: 0.7, pay: 8 },
};
// How much of a rotation counts as landed, and how little counts as not having started.
export const CLEAN = 0.85, BARELY = 0.06;
