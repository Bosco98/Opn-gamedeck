import test from "node:test";
import assert from "node:assert/strict";
import { player, press, step } from "./combat.js";
import { roster } from "./roster.js";

function duel(style = 0, gap = 1.54) {
  const a = player(0, style),
    b = player(1, (style + 1) % 4);
  // Fixed health pool for damage assertions.
  a.hp = b.hp = 100;
  a.x = -gap / 2;
  b.x = gap / 2;
  const hits = [];
  const frames = (n, keys = {}, other = {}) => {
    for (let i = 0; i < n; i++)
      step([a, b], [keys, other], 1 / 120, (target, blocked) => hits.push([target, blocked]));
  };
  return { a, b, hits, frames };
}

test("each fighter has a different ender on three confirmed punches", () => {
  for (const [id, style] of roster.entries()) {
    const { a, frames } = duel(id);
    for (let i = 1; i <= 3; i++) {
      press(a, "a");
      for (let n = 0; n < 64 && a.combo < i; n++) frames(1);
      assert.equal(a.combo, i);
    }
    assert.equal(a.lastMove, style.ender);
  }
});
test("Sky Rush covers the start gap and accepts a punch or kick after launch", () => {
  for (const key of ["a", "b"]) {
    const { a, b, frames } = duel(0, 2.98);
    press(a, "y");
    frames(22);
    assert.ok(b.launched);
    press(a, key);
    frames(34);
    assert.equal(a.combo, 2);
    assert.equal(b.airHits, 1);
    assert.equal(b.hp, key === "a" ? 81 : 82);
    frames(80);
    press(a, "y");
    frames(1);
    assert.equal(a.attack, null);
    frames(620);
    assert.equal(a.skillTime, 0);
  }
});
test("Iron Fist absorbs a jab but loses to a sweep", () => {
  const { a, b, frames } = duel(1);
  press(a, "y");
  press(b, "a");
  frames(40);
  assert.equal(a.hp, 97);
  assert.equal(b.hp, 83);
  const m = duel(1);
  press(m.a, "y");
  press(m.b, "b", { down: true });
  m.frames(40);
  assert.equal(m.b.hp, 100);
  assert.equal(m.a.attack, null);
});
test("Reversal punishes a strike and leaves Rin exposed on a miss", () => {
  const { a, b, frames } = duel(2);
  press(a, "y");
  press(b, "a");
  frames(38);
  assert.equal(a.hp, 100);
  assert.equal(b.hp, 85);
  const m = duel(2);
  press(m.a, "y");
  m.frames(44);
  assert.ok(m.a.stun > 0);
});
test("Fault Line defeats both guards but misses a jump", () => {
  for (const other of [{ x: true }, { x: true, down: true }, { up: true }]) {
    const { a, b, frames } = duel(3);
    press(a, "y");
    frames(48, {}, other);
    assert.equal(b.hp, other.up ? 100 : 82);
  }
});
test("down allows a short input window for low guard and low attacks", () => {
  const { a, b, frames } = duel();
  frames(5, { down: true }, { down: true });
  press(a, "b", { down: true });
  frames(36, { down: true }, { down: true, x: true });
  assert.equal(a.lastMove, "");
  assert.equal(a.attack.kind, "sweep");
  assert.equal(b.hp, 98);
  assert.equal(b.dodge, 0);
});
test("low guard ducks a jab but a body kick tracks a sidestep", () => {
  const { a, b, frames } = duel();
  press(a, "a");
  frames(40, {}, { x: true, down: true });
  assert.equal(b.hp, 100);
  press(a, "b", { move: -1 });
  frames(20, {}, { down: true });
  assert.equal(b.hp, 93);
});

test("dash requires a second directional tap and cannot repeat immediately", () => {
  const { a, frames } = duel(0, 5);
  frames(4, { move: 1 });
  frames(3);
  frames(1, { move: 1 });
  assert.equal(a.vx, 9);
  frames(4);
  frames(1, { move: 1 });
  assert.ok(a.dashCool > 0 && a.vx < 9);
});

test("duck a high kick and punish its recovery", () => {
  const { a, b, frames } = duel();
  press(b, "b");
  frames(46, { x: true, down: true });
  press(a, "a");
  frames(14);
  assert.equal(a.hp, 100);
  assert.equal(b.hp, 90);
  assert.equal(a.notice, "Punish");
});

test("Bo crouches under a high punch while winding up Fault Line", () => {
  const { a, b, frames } = duel(3);
  press(a, "y");
  press(b, "a");
  frames(40);
  assert.equal(a.hp, 100);
  assert.equal(b.hp, 100 - 18 - 4); // Fault Line plus the missed jab penalty.
});

test("a confirmed jab links before guard, a late follow-up is blockable", () => {
  for (const delay of [0, 24]) {
    const { a, b, frames } = duel();
    press(a, "a");
    frames(13);
    frames(delay, {}, { x: true });
    press(a, "a");
    frames(28, {}, { x: true });
    assert.equal(b.hp, delay ? 94 : 88);
    assert.equal(b.parry, 0);
  }
});

test("holding back blocks without parrying and leaves low attacks open", () => {
  const { a, b, frames } = duel();
  press(a, "a");
  frames(42, {}, { move: 1 });
  assert.equal(b.hp, 100);
  assert.equal(b.parry, 0);
  b.x = a.x + 1.54;
  press(a, "b", { down: true });
  frames(36, {}, { move: 1 });
  assert.equal(b.hp, 90);
});

test("a knockdown protects the defender and holding back creates room on wake-up", () => {
  const gaps = [];
  for (const retreat of [0, 1]) {
    const { a, b, frames } = duel();
    press(a, "b", { down: true });
    frames(38);
    assert.ok(b.knockdown > 0);
    frames(40, {}, { move: retreat });
    press(a, "a");
    frames(20, {}, { move: retreat });
    assert.equal(b.hp, 90);
    frames(30, {}, { move: retreat });
    assert.equal(b.knockdown, 0);
    assert.equal(b.rise, 0);
    gaps.push(b.x - a.x);
  }
  assert.ok(gaps[1] > gaps[0] + 0.5);
});

test("after an air finisher a new punch cannot become a kick", () => {
  const { a, b, frames } = duel();
  press(a, "y");
  frames(23);
  press(a, "b");
  frames(33);
  assert.ok(b.knockdown > 0);
  frames(30);
  press(a, "a");
  frames(14);
  assert.equal(a.attack.kind, "jab");
});

test("a low guard leaves the defender open to mid attacks", () => {
  for (const [button, move] of [
    ["b", -1],
    ["a", 1],
  ]) {
    const { a, b, frames } = duel();
    press(a, button, { move });
    frames(30, {}, { x: true, down: true });
    assert.ok(b.hp < 95);
  }
});

test("Needle ducks a jab, then converts to a cross", () => {
  const { a, b, frames } = duel(0, 1.86);
  press(a, "a", { move: -1 });
  press(b, "a");
  frames(24);
  assert.equal(a.hp, 100);
  assert.equal(a.lastMove, "jab");
  press(a, "a");
  frames(24);
  assert.equal(a.lastMove, "cross");
  assert.equal(a.combo, 2);
});

test("Anvil cracks a close guard but misses outside the pocket", () => {
  for (const gap of [1.6, 2.1]) {
    const { a, b, frames } = duel(1, gap);
    press(a, "a", { move: -1 });
    frames(52, {}, { x: true });
    assert.equal(b.hp, gap === 1.6 ? 86 : 100);
  }
});

test("Fade retreats through the active jab and punishes recovery", () => {
  for (const gap of [1.54, 1.7, 2.1, 2.25]) {
    const { a, b, frames } = duel(2, gap);
    press(a, "a", { move: -1 });
    press(b, "a");
    frames(36);
    assert.equal(a.hp, 100);
    assert.equal(b.hp, 85);
  }
});

test("Gate tracks a step and creates distance", () => {
  const { a, b, frames } = duel(3, 1.95);
  press(a, "a", { move: -1 });
  frames(54, {}, { down: true });
  assert.equal(b.hp, 92);
  assert.ok(b.x - a.x > 2.8);
});

test("a body kick loop leaves a block window even at the wall", () => {
  for (const wall of [false, true]) {
    const { a, b, frames } = duel();
    if (wall) {
      b.x = 4.7;
      a.x = 3.16;
    }
    for (let i = 0; i < 360; i++) {
      if (!a.buffer) press(a, "b", { move: -1 });
      frames(1, {}, { x: i >= 18 });
    }
    assert.ok(b.hp >= 77);
    assert.ok(a.combo < 2);
  }
});

test("guard tapping still blocks but does not refresh a parry", () => {
  for (const release of [1, 28]) {
    const { a, b, frames } = duel();
    frames(13, {}, { x: true });
    frames(release);
    press(a, "a");
    frames(13, {}, { x: true });
    assert.equal(!!b.parry, release === 28);
    assert.equal(b.hp, 100);
  }
});

test("break away spends 50 heat to interrupt grounded pressure", () => {
  const { a, b, frames } = duel();
  b.heat = 40;
  press(a, "a");
  frames(13);
  assert.equal(b.heat, 50);
  press(a, "a");
  press(b, "y", { x: true });
  frames(30);
  assert.equal(b.heat, 0);
  assert.equal(b.hp, 94);
  assert.ok(b.x - a.x > 2.5);
  assert.equal(a.combo, 0);
});

test("escape cannot remove the penalty for a missed reversal", () => {
  const { a, frames } = duel(2);
  a.heat = 60;
  press(a, "y");
  frames(42);
  press(a, "y", { x: true });
  frames(1);
  assert.equal(a.heat, 60);
  assert.ok(a.stun > 0);
});
