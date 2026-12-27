# Cosmic Ollie relay (Cloudflare Worker)

Passes messages between up to four players in a race room. See `worker.js` for the rules.
It is a separate worker from `farmhop-relay` and `highlands-server`, on the same account.

Deploy, from this folder: `npx wrangler@3 deploy`. The address goes in `../net.js`.

Test locally: `npx wrangler@3 dev --port 8790`, then open the game on localhost with
`?debug&relay=ws://127.0.0.1:8790`. `node test.mjs ws://127.0.0.1:8790` checks the room rules.
