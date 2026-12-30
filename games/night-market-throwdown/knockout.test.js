import { test } from "node:test";
import assert from "node:assert/strict";
import { knockout, advanceKO, stop, landing, duration } from "./knockout.js";
import { player, step } from "./combat.js";

test("a full health fight reaches a knockout and scores only the finishing strike once", () => {
  const fighters = [player(0), player(1)];
  let strikes = 0;
  for (let i = 0; i < 120 * 45 && fighters[1].hp; i++) {
    step(fighters, [{ move: 1, b: i % 72 === 0 }, {}], 1 / 120, () => strikes++);
  }
  assert.equal(fighters[1].hp, 0);
  assert.equal(strikes, 15);
  const score = fighters[0].score;
  const ko = knockout(fighters),
    impacts = [];
  const tick = (dt) => advanceKO(ko, fighters, dt, (x, i) => impacts.push(i));
  tick(stop);
  assert.equal(fighters[1].x, ko.origin[1].x);
  tick((landing - stop) * 0.5);
  assert.ok(fighters[1].y > 0.5);
  assert.equal(impacts.length, 0);
  for (let i = 0; i < 120 * 2; i++) tick(1 / 120);
  assert.deepEqual(impacts, [1]);
  assert.equal(ko.age, duration);
  assert.equal(fighters[1].fall, 1);
  assert.equal(fighters[0].salute, 1);
  assert.equal(fighters[1].salute, undefined);
  assert.equal(fighters[0].score, score);
  assert.ok(fighters[1].y < 1e-4);
});
test("a double KO sends the fighters apart and lands both once even with slow frames", () => {
  const fighters = [player(0), player(1)];
  fighters.forEach((f) => (f.hp = 0));
  const ko = knockout(fighters),
    hits = [];
  for (let i = 0; i < 11; i++) advanceKO(ko, fighters, 0.18, (x, i) => hits.push(i));
  assert.deepEqual(hits, [0, 1]);
  assert.ok(fighters[0].x < ko.origin[0].x && fighters[1].x > ko.origin[1].x);
});
