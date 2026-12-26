// The tricks Ollie can do, one entry each. Ids are 'trick-' and the name in English
// ('trick-front-flip', 'trick-back-flip'), used the same way in saves, quests, sounds and lang.js.
//   free    known from the start (others are kept in save.tricks once they are unlocked)
//   charge  seconds of holding for full power
//   air, ramp, jelly   upward speed it gives off flat river, a ramp's lip and a jelly: [tap, full power]
export const TRICKS = {
  'trick-ollie': { free: true, charge: 2, air: [6.5, 12.5], ramp: [3, 8], jelly: [2.5, 8] },
};
