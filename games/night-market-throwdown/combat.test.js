import test from "node:test";
import assert from "node:assert/strict";
import { player, step, press } from "./combat.js";

function match() {
  const a = player(0),
    b = player(1);
  a.x = -0.74;
  b.x = 0.74;
  const impacts = [];
  function frames(count, p1 = {}, p2 = {}) {
    for (let n = 0; n < count; n++) step([a, b], [p1, p2], 1 / 120, (...args) => impacts.push(args));
  }
  return { a, b, impacts, frames };
}

test("A jab and cross lead to a launch kick and build heat", () => {
  const { a, b, impacts, frames } = match();
  frames(98, { a: true });
  assert.equal(impacts.length, 3);
  assert.equal(a.combo, 3);
  assert.ok(b.vy > 0);
  assert.equal(a.heat, 60);
  assert.equal(b.hp, 77);
});

test("A late guard parries, an early guard takes chip damage", () => {
  const { a, b, frames } = match();
  frames(23, { b: true }, { x: true });
  assert.equal(b.hp, 98);
  assert.equal(a.stun, 0);
  const late = match();
  late.frames(17, { b: true });
  late.frames(7, { b: true }, { x: true });
  assert.equal(late.b.hp, 100);
  assert.ok(late.a.stun > 0);
  assert.equal(late.b.heat, 23);
});

test("Full heat breaks guard and consumes heat once", () => {
  const { a, b, frames } = match();
  a.heat = 100;
  press(a, "y");
  frames(32, {}, { x: true });
  assert.equal(b.hp, 78);
  assert.equal(a.heat, 0);
  assert.ok(b.stun > 0);
});

test("Simultaneous contact allows a double knockout", () => {
  const { a, b, frames } = match();
  a.hp = b.hp = 1;
  frames(13, { a: true }, { a: true });
  assert.equal(a.hp, 0);
  assert.equal(b.hp, 0);
});

test("A dodge avoids contact and cannot immediately repeat", () => {
  const { b, frames } = match();
  frames(46, { b: true }, { down: true });
  assert.equal(b.hp, 100);
  assert.equal(b.dodge, 0);
  assert.ok(b.cool > 0);
});

test("the lead jab, rear cross and kick have distinct reactions and retain the contact distance", () => {
  const { a, b, frames } = match();
  const reactions = [];
  for (let i = 0; i < 100; i++) {
    const before = b.hp;
    frames(1, { a: true });
    if (b.hp === before) continue;
    reactions.push([a.attack.side, b.reaction, before - b.hp]);
    assert.ok(Math.abs(a.attack.contactGap - Math.abs(a.x - b.x)) < 1e-6);
  }
  assert.deepEqual(reactions, [
    [-1, "jab", 6],
    [1, "cross", 6],
    [1, "launch", 11],
  ]);
  assert.equal(a.score, 335);
});

function sequence(keys, jump = false) {
  const m = match();
  const moves = [];
  press(m.a, keys[0]);
  for (let i = 0; i < 144; i++) {
    m.frames(1, {}, { up: jump && moves.length === 2 });
    if (m.impacts.length > moves.length) {
      moves.push(m.a.lastMove);
      press(m.a, keys[moves.length]);
    }
  }
  return { moves, hp: m.b.hp, y: m.b.y };
}

test("Punch, kick, punch launches the opponent", () => {
  const { moves, hp, y } = sequence("aba");
  assert.deepEqual(moves, ["jab", "body", "uppercut"]);
  assert.equal(hp, 73);
  assert.ok(y > 0);
});

test("A sweep hits a grounded rival but misses a jumping rival", () => {
  assert.deepEqual(sequence("aab"), { moves: ["jab", "cross", "sweep"], hp: 78, y: 0 });
  assert.equal(sequence("aab", true).hp, 88);
});

test("A parry allows one immediate counter hook", () => {
  const { a, b, frames } = match();
  frames(13, { a: true }, { x: true });
  press(b, "a");
  frames(18);
  assert.equal(b.lastMove, "hook");
  assert.equal(a.hp, 88);
  assert.equal(b.counter, 0);
});

test("A blocked jab cannot unlock the body kick", () => {
  const { a, frames } = match();
  frames(20, {}, { x: true });
  frames(13, { a: true }, { x: true });
  press(a, "b");
  frames(26);
  assert.equal(a.attack.kind, "high");
});

test("A timed parry keeps a long kick in range for the counter", () => {
  const { a, b, frames } = match();
  b.x = a.x + 2.2;
  press(a, "b");
  frames(16);
  frames(19, {}, { x: true });
  press(b, "a");
  frames(21);
  assert.equal(a.hp, 88);
  assert.equal(b.lastMove, "hook");
});

test("Holding punch at the edge starts another string after the finisher", () => {
  const { a, b, frames } = match();
  b.x = 4.7;
  a.x = b.x - 1.54;
  frames(148, { a: true });
  assert.equal(a.attack.kind, "jab");
  assert.equal(a.combo, 1);
});
