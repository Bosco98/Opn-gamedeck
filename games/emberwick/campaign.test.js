import test from "node:test";
import assert from "node:assert/strict";
import { Campaign } from "./campaign.js";
import { playCampaign } from "../tools/play-campaign.mjs";
import { total, passages, chapters } from "./chapters.js";
import { route } from "./journey.js";
const idle = { dx: 0 };
const start = (n, extra = {}) => {
  const r = new Campaign(() => {}, { n, score: 0, shards: 0, ...extra });
  r.startRun();
  return r;
};
test("a fresh run clears all five guardians with controls alone", () => {
  const result = playCampaign();
  assert.equal(result.passages, total);
  assert.ok(result.seconds > 3 * 3600);
});
test("every route has a distinct layout and three glass shards", () => {
  const paths = new Set();
  for (let i = 0; i < chapters.length * passages; i++) {
    const r = route(i);
    paths.add(JSON.stringify(r.stones.map((s) => s.x)));
    assert.equal(r.shards.length, 3);
    assert.equal(r.stones.at(-1).kind, "goal");
  }
  assert.equal(paths.size, total);
});
test("chapter progress is shared and either player can carry the flame", () => {
  const r = start(passages - 1);
  r.setSlot(1, true);
  const pad = r.stones.at(-1);
  Object.assign(r.players[1], { x: pad.center, y: 0, floor: pad });
  r.step([idle, idle]);
  assert.equal(r.phase, "chapter");
  assert.equal(r.save.n, passages);
  r.startRun([false, true]);
  assert.equal(r.n, passages);
  assert.ok(!r.players[0] && r.players[1]);
});
test("reloading an arena preserves shards and a defeat restarts the fight", () => {
  const r = start(total - 1, { seals: 204 });
  r.shards[0].taken = true;
  r.arrive(r.players[0]);
  const copy = new Campaign(() => {}, structuredClone(r.save));
  copy.startRun();
  assert.equal(copy.save.shards, 1);
  assert.equal(copy.hearts, 7);
  copy.hearts = 0;
  copy.step([idle]);
  assert.equal(copy.phase, "lost");
  copy.startRun();
  assert.equal(copy.boss.hp, 3);
  assert.equal(copy.save.shards, 1);
});
test("the jar shield blocks a hit and expires", () => {
  const r = start(0);
  r.step([{ dx: 0, flare: true }]);
  r.hurt(r.players[0]);
  assert.equal(r.hearts, 5);
  for (let i = 0; i < 90; i++) r.step([idle]);
  r.hurt(r.players[0]);
  assert.equal(r.hearts, 4);
});
test("dash unlocks after the vale and solar flare opens a ward", () => {
  const first = start(0),
    mill = start(80),
    spire = start(320);
  for (const r of [first, mill]) r.step([{ dx: 1, boost: true }]);
  assert.equal(first.players[0].dash, 0);
  assert.ok(mill.players[0].dash > 0);
  const gate = spire.gates[1];
  spire.players[0].x = gate.x - 2;
  spire.step([{ dx: 1, flare: true }]);
  assert.ok(gate.open && spire.charge < 0.1);
});

test("the first guard blocks passage until Wick frees the ferry light", () => {
  const r = start(0);
  assert.equal(r.cages.length, 3);
  const guard = r.cages[0];
  for (let i = 0; i < 75; i++) r.step([{ dx: 1 }]);
  assert.ok(guard.warning && r.players[0].x < guard.home);
  for (let i = 0; i < 15; i++) r.step([{ dx: 0, attack: true }]);
  assert.equal(guard.hp, 2);
  assert.equal(guard.warning, false);
  for (let i = 0; i < 72; i++) r.step([{ dx: 0, attack: true }]);
  assert.ok(guard.dead);
  assert.equal(r.kills, 1);
  assert.ok(r.fuel > 90);
});

test("the Toll Keeper blocks strikes while charging and takes reflected damage", () => {
  const r = start(0);
  const p = r.players[0],
    k = r.keeper;
  Object.assign(p, { x: k.home - 1.3, floor: r.stones.at(-1) });
  for (let i = 0; i < 100; i++) r.step([{ dx: 0, attack: true }]);
  assert.equal(k.hp, k.max);
  for (let i = 0; i < 55; i++) r.step([{ dx: 0, flare: true }]);
  assert.equal(k.hp, k.max - 2);
  assert.equal(r.hearts, r.maxHearts);
});
