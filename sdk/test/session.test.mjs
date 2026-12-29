import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as tick } from "node:timers/promises";
import { host, join, MemoryAdapter, registerProfile } from "../dist/index.js";

async function setup(t, controller = "menu") {
  const adapter = new MemoryAdapter();
  const deck = await host({ adapter, controller, maxPlayers: 1 });
  t.after(() => deck.close());
  const options = { adapter, controller, room: deck.code, reconnect: false };
  return { deck, options };
}

test("a phone receives the initial layout and role in order", async (t) => {
  const { deck, options } = await setup(t);
  deck.on("join", (player) => {
    player.send("layout", "tilt");
    player.send("crown", true);
  });
  const phone = await join(options);
  const messages = [];
  phone.on("message", (message) => messages.push(message));
  deck.broadcast("layout", "menu");
  await tick();
  assert.deepEqual(messages, [
    { type: "layout", data: "tilt" },
    { type: "crown", data: true },
    { type: "layout", data: "menu" },
  ]);
});

test("a quick reload keeps the same player and triggers a state update", async (t) => {
  const { deck, options } = await setup(t);
  const events = [];
  for (const event of ["join", "disconnect", "reconnect", "leave"]) {
    deck.on(event, () => events.push(event));
  }
  const first = await options.adapter.join(deck.code);
  let welcome;
  first.onMessage((raw) => { welcome ??= JSON.parse(raw); });
  const hello = { t: "hello", profile: options.controller };
  first.send(JSON.stringify(hello));
  await tick();
  const second = await options.adapter.join(deck.code);
  second.send(JSON.stringify({ ...hello, resume: welcome.resume }));
  first.send(JSON.stringify({ t: "bye" }));
  await tick();
  assert.deepEqual(events, ["join", "reconnect"]);
  assert.equal(deck.players[0].id, welcome.playerId);
});

test("a renderer failure releases the only player slot", async (t) => {
  registerProfile({ id: "broken", render() { throw new Error("render failed"); } });
  const { deck, options } = await setup(t, "broken");
  await assert.rejects(join({ ...options, mount: {}, landscape: false }), /render failed/);
  await tick();
  assert.equal(deck.playerCount, 0);
  await join(options);
});

test("a dropped connection resumes the original slot", async (t) => {
  const { deck, options } = await setup(t);
  const phone = await join({ ...options, reconnect: true });
  const original = deck.players[0];
  const events = [];
  phone.on("disconnect", () => events.push("disconnect"));
  phone.on("reconnect", () => events.push("reconnect"));
  original.connection.close();
  await tick();
  assert.deepEqual(events, ["disconnect", "reconnect"]);
  assert.equal(deck.players[0], original);
  assert.equal(phone.playerId, original.id);
  phone.leave();
  await tick();
  assert.equal(deck.playerCount, 0);
});

test("leave during a pending reconnect cancels the new handshake", async (t) => {
  const { deck, options } = await setup(t);
  const phone = await join({ ...options, reconnect: true });
  const connect = options.adapter.join.bind(options.adapter);
  let release;
  options.adapter.join = (room) => new Promise((resolve) => {
    release = () => resolve(connect(room));
  });
  let resumed = false;
  deck.on("reconnect", () => { resumed = true; });
  deck.players[0].connection.close();
  await tick();
  phone.leave();
  release();
  await tick();
  assert.equal(resumed, false);
  assert.equal(phone.status, "closed");
});
