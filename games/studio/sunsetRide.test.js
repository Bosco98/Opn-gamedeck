import test from "node:test";
import assert from "node:assert/strict";
import {
  ride,
  skater,
  obstacles,
  outcome,
  rival,
  clamp,
  width,
} from "./sunsetRide.js";

function tick(p, input = {}, frame = 1) {
  ride(p, { press: {}, ...input }, 1 / 60, frame / 60, () => {});
}
function simulate(mode, steer) {
  const p = skater(0, mode),
    bot = skater(1, mode);
  bot.s = 5;
  for (let frame = 1; frame <= 7300; frame++) {
    const gate = obstacles.find((g) => g.s > p.s);
    const seconds = gate ? (gate.s - p.s) / p.v : Infinity;
    const aim = gate && ["sky", "bounty"].includes(mode) ? gate.x : 0;
    const jump = steer && seconds < (mode === "sky" ? 1.1 : 0.36);
    const x = steer
      ? Math.round(clamp((aim - p.x) * 0.85 - p.vx * 0.075, -1, 1))
      : 0;
    tick(p, { x, a: true, b: jump, press: { b: jump && !p.h } }, frame);
    assert.ok([p.x, p.s, p.v, p.h, p.wing].every(Number.isFinite));
    if (mode === "rain") rival(bot, frame / 60);
    const result = outcome(mode, [p, bot], 1, frame / 60);
    if (result) return { p, result };
  }
  assert.fail("Run did not end");
}
for (const mode of ["rain", "sky", "bounty", "coast"])
  test("A controlled run beats holding push in " + mode, () => {
    const { p, result } = simulate(mode, true);
    assert.equal(result[0], mode === "rain" ? "First place" : "Run complete");
    assert.notEqual(simulate(mode, false).result[0], result[0]);
    if (mode === "sky") assert.equal(p.rings, 8);
    if (mode === "bounty") assert.equal(p.stars, 24);
  });
test("A slide cannot accelerate the launch or pay for jumping out of a carve", () => {
  const a = skater(0),
    b = skater(0);
  for (let i = 0; i < 120; i++) {
    tick(a, { a: true, xBtn: true });
    tick(b, { a: true });
    assert.ok(a.v <= b.v + 0.001);
  }
  a.charge = 0.6;
  tick(a, { press: { b: true } });
  assert.equal(a.boost, 0);
  b.charge = 0.6;
  tick(b);
  assert.ok(b.boost > 0);
});
test("A spill recovers in less than a second at the same spot", () => {
  const p = skater(0);
  p.x = obstacles[0].x;
  p.s = obstacles[0].s - 0.05;
  tick(p);
  const s = p.s;
  assert.equal(p.falls, 1);
  for (let j = 0; j < 50; j++) tick(p);
  assert.equal(p.fall, 0);
  assert.equal(p.s, s);
  assert.equal(p.x, 0);
});
test("High Stakes awards the risky lane triple and checks clearance", () => {
  for (const [x, h, stars, falls] of [
    [-2.1, 0, 1, 0],
    [2.1, 0, 0, 1],
    [2.1, 1, 3, 0],
  ]) {
    const p = Object.assign(skater(0, "bounty"), { x, h, s: 153.97 });
    tick(p);
    assert.equal(p.stars, stars);
    assert.equal(p.falls, falls);
  }
});
test("Sky rings use the circular opening and surge spends glide energy", () => {
  for (const [x, h, rings] of [
    [2.1, 2.85, 1],
    [3.8, 1.8, 0],
    [2.1, 0, 0],
  ]) {
    const p = Object.assign(skater(0, "sky"), { x, h, s: 153.97 });
    tick(p);
    assert.equal(p.rings, rings);
  }
  const p = skater(0, "sky");
  tick(p, { press: { y: true } });
  assert.equal(p.meter, 55);
  tick(p, { press: { b: true }, b: true });
  for (let j = 0; j < 30; j++) tick(p, { b: true });
  assert.ok(p.meter < 55 && p.wing > 0.8);
});
test("Two riders have a bounded finish window and rewards break equal finish times", () => {
  const a = skater(0, "bounty"),
    b = skater(1, "bounty");
  a.finish = 60;
  a.stars = 3;
  b.stars = 6;
  assert.equal(outcome("bounty", [a, b], 2, 61), undefined);
  assert.equal(outcome("bounty", [a, b], 2, 72)[0], "Player 1 wins");
  b.finish = 60;
  assert.equal(outcome("bounty", [a, b], 2, 60)[0], "Player 2 wins");
  assert.equal(outcome("rain", [a, b], 2, 60)[0], "Draw");
});
test("A launch kickflip cannot skip the acceleration phase", () => {
  const rider = skater(0);
  for (let i = 0; i < 180; i++) {
    const v = rider.v;
    tick(rider, { a: true, press: { b: i === 10, y: i === 14 } }, i);
    assert.ok(rider.v - v <= 0.1);
  }
  assert.equal(rider.score, 120);
  assert.ok(rider.v < 20);
});

test("An edge clip keeps momentum and steering on both sides", () => {
  for (const side of [-1, 1]) {
    const p = skater(0);
    p.x = side * (width - 0.23);
    p.vx = side * 5;
    p.v = 28;
    tick(p, { a: true });
    assert.ok(p.scrape > 0 && !p.fall && p.safe <= 0);
    assert.ok(p.v > 25 && p.x * side > 5);
    for (let i = 0; i < 15; i++) tick(p, { a: true, x: -side });
    assert.ok(p.s > 5 && side * p.x < 4.6 && !p.falls);
  }
});
test("Sustained rail contact slows the rider without a forced stop", () => {
  const p = skater(0);
  p.v = 29;
  p.x = width;
  for (let i = 0; i < 90; i++) tick(p, { a: true, x: 1 });
  assert.ok(!p.falls && p.v > 10 && p.v < 20 && p.s > 20);
});

test("The rider loads first, turns faster at speed and settles on release", () => {
  const travel = [10, 25].map((v) => {
    const p = skater(0);
    p.v = v;
    p.x = 0;
    p.path = { bend: () => 0, slope: () => 0 };
    tick(p, { x: 1 });
    assert.ok(p.load > p.turn && p.turn > 0);
    for (let i = 1; i < 15; i++) tick(p, { x: 1 }, i);
    const distance = p.x;
    for (let i = 15; i < 30; i++) tick(p, {}, i);
    assert.ok(Math.abs(p.vx) < 0.3);
    return distance;
  });
  assert.ok(travel[1] > travel[0] * 1.5);
});

test("Coasting gains speed on a steep descent and sheds it on a flat stretch", () => {
  const coast = (s) => {
    const p = skater(0);
    p.v = 22;
    p.s = s;
    for (let i = 0; i < 12; i++) tick(p, {}, i);
    return p.v;
  };
  assert.ok(coast(0) > 22);
  assert.ok(coast(100) < 22);
});

test("Both trucks cross a joint, while a jump clears it with one landing", () => {
  for (const jumping of [false, true]) {
    const p = skater(0),
      events = [];
    p.s = 4;
    p.v = 12;
    for (let i = 0; i < 60; i++)
      ride(
        p,
        { press: { b: jumping && i === 0 } },
        1 / 60,
        i / 60,
        () => {},
        (kind) => events.push(kind),
      );
    assert.deepEqual(events, jumping ? ["land"] : ["joint", "joint"]);
  }
});

test("Wet bends lose grip earlier and recover on a straight", () => {
  for (const mode of ["rain", "coast"]) {
    const p = skater(0, mode);
    p.v = 28;
    p.path = { bend: () => 0.02, slope: () => 0 };
    for (let i = 0; i < 6; i++) tick(p);
    assert.equal(p.slip > 0, mode === "rain");
    p.path.bend = () => 0;
    for (let i = 0; i < 30; i++) tick(p);
    assert.ok(p.slip < 0.01);
  }
});

test("A held carve builds yaw, opens the tuck and then straightens", () => {
  const p = skater(0);
  p.path = { bend: () => 0, slope: () => 0 };
  p.v = 24;
  p.x = 0;
  for (let i = 0; i < 30; i++) tick(p);
  assert.ok(p.tuck > 0.95);
  tick(p, { x: 1 });
  assert.ok(p.load > p.turn && p.turn > p.heading && p.heading > 0);
  for (let i = 1; i < 18; i++) tick(p, { x: 1 });
  assert.ok(p.heading > 0.18 && p.tuck < 0.2);
  for (let i = 0; i < 15; i++) tick(p);
  assert.ok(Math.abs(p.heading) < 0.01 && p.tuck > 0.8);
});

test("Midair steering cannot reverse the takeoff line instantly", () => {
  const p = skater(0);
  p.path = { bend: () => 0, slope: () => 0 };
  p.v = 22;
  for (let i = 0; i < 14; i++) tick(p, { x: -1 });
  tick(p, { x: -1, press: { b: true } });
  for (let i = 0; i < 12; i++) tick(p, { x: 1 });
  assert.ok(p.h > 0 && p.heading < 0 && p.vx < 0);
});
