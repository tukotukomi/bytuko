// Cosmic Ollie relay (Cloudflare Worker + Durable Object).
//
// Up to four players share a room named after a six-letter code. Every player's device
// runs its own race; the relay only passes their messages round. It never keeps or logs
// what they say. While a room is alive it remembers which seat belongs to which random
// device id, so a phone that drops out for a moment gets its own seat back.
//
//   wss://<worker>/room/cosmic-ABCDEF?pid=<random id the device keeps>[&join=1]
//
//   - join=1 only enters a room that exists; without it, the room is made.
//   - A player's message reaches the others as {"p":<seat>,"m":<message>}.
//   - {"t":"sys", ...} notes say who joined or left and who leads (lead: a seat).
//     The one who made the room leads; while they are away, the lowest seat does.
//   - Only the leader may send "go" (start a race) and "set" (choose the galaxy).

const ALLOWED_ORIGINS = ["https://bytuko.fun", "https://www.bytuko.fun", "http://localhost:5530"];
const ROOM = /^cosmic-[A-HJKMNP-Z2-9]{6}$/, PID = /^[A-Za-z0-9_-]{8,64}$/;
const SEATS = 4, MAX_MESSAGE = 2048, MAX_PER_SECOND = 40, KEEP = 30 * 60 * 1000;   // an empty room waits half an hour, e.g. while its maker sends the invite

export default {
  async fetch(request, env) {
    const url = new URL(request.url), match = url.pathname.match(/^\/room\/([^/]+)$/);
    if (!match) return new Response("Cosmic Ollie relay");
    const origin = request.headers.get("Origin");
    if (origin && !ALLOWED_ORIGINS.includes(origin)) return new Response("Origin not allowed", { status: 403 });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket upgrade", { status: 426 });
    if (!ROOM.test(match[1]) || !PID.test(url.searchParams.get("pid") || "")) return new Response("Bad room or player id", { status: 400 });
    return env.ROOM.get(env.ROOM.idFromName(match[1])).fetch(request);
  },
};

export class Room {
  constructor(state) {
    this.state = state;
    this.state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.recent = new WeakMap();
  }

  send(ws, obj) { try { ws.send(typeof obj === "string" ? obj : JSON.stringify(obj)); } catch (e) {} }
  who(ws) { return ws.deserializeAttachment() || {}; }
  // everyone here now, except one socket on its way out
  here(but) { return this.state.getWebSockets("player").filter((w) => w !== but && !this.who(w).gone); }
  leader(room, but) {
    const all = this.here(but).map((w) => this.who(w)), maker = all.find((a) => a.pid === room.maker);
    return maker ? maker.p : all.length ? Math.min(...all.map((a) => a.p)) : 0;
  }

  async fetch(request) {
    const url = new URL(request.url), pid = url.searchParams.get("pid"), pair = new WebSocketPair(), [client, server] = Object.values(pair);
    const refuse = (ev, code) => { server.accept(); this.send(server, { t: "sys", ev }); server.close(code, ev); return new Response(null, { status: 101, webSocket: client }); };

    let room = await this.state.storage.get("room");
    if (room && !this.here().length && Date.now() > room.until) room = null;
    if (!room && url.searchParams.get("join")) return refuse("none", 4004);
    room ||= { maker: pid, seats: {} };

    for (const old of this.state.getWebSockets("pid:" + pid)) { old.serializeAttachment({ ...this.who(old), gone: true }); this.send(old, { t: "sys", ev: "replaced" }); try { old.close(4000, "replaced"); } catch (e) {} }
    const taken = new Set(this.here().map((w) => this.who(w).p)), kept = new Set(Object.values(room.seats)), free = [1, 2, 3, 4].slice(0, SEATS).filter((p) => !taken.has(p));
    if (!free.length) return refuse("full", 4001);
    const mine = room.seats[pid], p = free.includes(mine) ? mine : free.find((s) => !kept.has(s)) || free[0];
    for (const k in room.seats) if (room.seats[k] === p) delete room.seats[k];
    room.seats[pid] = p; room.until = Date.now() + KEEP;
    await this.state.storage.put("room", room);

    this.state.acceptWebSocket(server, ["player", "pid:" + pid]);
    server.serializeAttachment({ p, pid });
    const lead = this.leader(room);
    this.send(server, { t: "sys", ev: "welcome", p, lead, players: this.here().map((w) => this.who(w).p) });
    for (const w of this.here(server)) this.send(w, { t: "sys", ev: "joined", p, lead });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== "string") return;
    if (message.length > MAX_MESSAGE) { ws.close(1009, "message too large"); return; }
    const now = Date.now(), stamps = (this.recent.get(ws) || []).filter((t) => now - t < 1000);
    if (stamps.length >= MAX_PER_SECOND) { ws.close(1008, "rate limit"); return; }
    stamps.push(now); this.recent.set(ws, stamps);
    let m; try { m = JSON.parse(message); } catch (e) { return; }
    const { p, gone } = this.who(ws); if (gone || !p || !m || typeof m !== "object") return;
    if (m.t === "go" || m.t === "set") { const room = await this.state.storage.get("room"); if (!room || this.leader(room) !== p) return; }
    const out = '{"p":' + p + ',"m":' + message + "}";
    for (const w of this.here(ws)) this.send(w, out);
  }

  webSocketClose(ws) { return this.left(ws); }
  webSocketError(ws) { return this.left(ws); }
  async left(ws) {
    const { p, gone } = this.who(ws); try { ws.close(); } catch (e) {}
    if (!p || gone) return;                                            // replaced by its own reconnect
    ws.serializeAttachment({ ...this.who(ws), gone: true });
    const room = await this.state.storage.get("room"); if (!room) return;
    const lead = this.leader(room, ws); for (const w of this.here(ws)) this.send(w, { t: "sys", ev: "left", p, lead });
    if (!lead) { room.until = Date.now() + KEEP; await this.state.storage.put("room", room); await this.state.storage.setAlarm(room.until + 1000); }
  }
  async alarm() {
    const room = await this.state.storage.get("room"); if (!room || this.here().length) return;
    if (Date.now() >= room.until) await this.state.storage.deleteAll(); else await this.state.storage.setAlarm(room.until + 1000);
  }
}
