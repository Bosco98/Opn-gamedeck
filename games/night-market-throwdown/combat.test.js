import test from "node:test";
import assert from "node:assert/strict";
import { player, step, press } from "./combat.js";

function match() {
  const a = player(0),
    b = player(1);
  // Fixed health pool for damage assertions.
  a.hp = b.hp = 100;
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
  press(a, "a");
  frames(14);
  press(a, "a");
  frames(23);
  press(a, "b", { move: 1 });
  frames(38);
  assert.equal(impacts.length, 3);
  assert.equal(a.combo, 3);
  assert.ok(b.vy > 0);
  assert.equal(a.heat, 60);
  assert.equal(b.hp, 77);
});

test("A late guard parries, an early guard takes chip damage", () => {
  const { a, b, frames } = match();
  frames(35, { b: true }, { x: true });
  assert.equal(b.hp, 98);
  assert.equal(a.stun, 0);
  const late = match();
  late.frames(28, { b: true });
  late.frames(7, { b: true }, { x: true });
  assert.equal(late.b.hp, 100);
  assert.ok(late.a.stun > 0);
  assert.equal(late.b.heat, 23);
});

test("Full heat breaks guard and consumes heat once", () => {
  const { a, b, frames } = match();
  a.heat = 100;
  press(a, "y");
  frames(44, {}, { x: true });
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
  press(a, "a");
  for (let i = 0; i < 100; i++) {
    const before = b.hp;
    frames(1);
    if (b.hp === before) continue;
    reactions.push([a.attack.side, b.reaction, before - b.hp]);
    if (reactions.length === 1) press(a, "a");
    if (reactions.length === 2) press(a, "b", { move: 1 });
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
  let peak = 0;
  press(m.a, keys[0]);
  for (let i = 0; i < 144; i++) {
    m.frames(1, {}, { up: jump && moves.length === 2 });
    peak = Math.max(peak, m.b.y);
    if (m.impacts.length > moves.length) {
      moves.push(m.a.lastMove);
      press(m.a, keys[moves.length]);
    }
  }
  return { moves, hp: m.b.hp, y: peak };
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
  frames(27);
  frames(19, {}, { x: true });
  press(b, "a");
  frames(21);
  assert.equal(a.hp, 88);
  assert.equal(b.lastMove, "hook");
});

test("Holding punch at the edge gives exactly one jab until release", () => {
  const { a, b, frames } = match();
  b.x = 4.7;
  a.x = b.x - 1.54;
  frames(148, { a: true });
  assert.equal(b.hp, 94);
  assert.equal(a.attack, null);
  frames(2);
  frames(14, { a: true });
  assert.equal(b.hp, 88);
});

test("a double tap retreats outside a high kick while a single tap guards", () => {
  for (const dash of [false, true]) {
    const { a, b, frames, impacts } = match();
    press(a, "b");
    frames(3, {}, { move: 1 });
    if (dash) frames(2);
    frames(42, {}, { move: 1 });
    assert.equal(impacts.length, dash ? 0 : 1);
    assert.equal(b.hp, dash ? 100 : 98);
    if (dash) assert.ok(b.x - a.x > 2);
  }
});

test("a blocked high kick gives time to release guard and return a jab", () => {
  const { a, b, frames } = match();
  press(a, "b");
  frames(35, {}, { x: true });
  assert.ok(b.brace > 0 && b.reply > 0);
  press(b, "a");
  frames(5);
  assert.equal(b.attack, null);
  frames(20);
  assert.equal(b.lastMove, "jab");
  assert.equal(a.hp, 94);
  assert.equal(b.reply, 0);
});

test("a high kick shows its windup before the defender commits to a duck", () => {
  const { a, b, frames } = match();
  press(a, "b");
  frames(26);
  assert.ok(a.attack.time < a.attack.start);
  frames(20, {}, { x: true, down: true });
  assert.equal(b.hp, 100);
  assert.equal(a.attack.hit, undefined);
});

test("walking accelerates, reverses and stops without drifting", () => {
  const { a, frames } = match();
  frames(1, { move: -1 });
  const initial = a.pace;
  frames(12, { move: -1 });
  assert.ok(a.pace < initial && initial < 0);
  frames(1, { move: 1 });
  assert.ok(a.pace < 0);
  frames(10, { move: 1 });
  assert.ok(a.pace > 0);
  frames(10);
  const x = a.x;
  frames(20);
  assert.equal(a.x, x);
});

test("three taps link at fast, moderate and delayed intervals", () => {
  for (const spacing of [10, 21, 34, 42]) {
    const { a, frames, impacts } = match();
    a.human = true;
    for (let i = 0; i < 3; i++) {
      press(a, "a");
      frames(spacing);
    }
    frames(70);
    assert.equal(impacts.length, 3);
  }
});

test("blocking clears the extra queued combo tap", () => {
  const { a, frames } = match();
  a.human = true;
  press(a, "a");
  frames(3, {}, { x: true });
  press(a, "a");
  press(a, "b");
  assert.equal(a.nextTap, "b");
  frames(24, {}, { x: true });
  assert.ok(!a.nextTap);
});
