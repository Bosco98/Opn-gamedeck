import test from "node:test";
import assert from "node:assert/strict";
import {
  rider,
  ride,
  lines,
  rival,
  disciplines,
  length,
  reward,
  bank,
} from "./rushRide.js";

const dt = 1 / 120;
function race(p, drive, seconds = 85) {
  for (let i = 0; i < seconds / dt && !p.finish; i++) {
    const input = drive(p, i);
    ride(p, { x: 0, press: {}, ...input }, dt, (i + 1) * dt);
  }
  return p;
}
test("both trails have equivalent mirrored ramp, obstacle and pad placements", () => {
  for (const key of ["jumps", "obstacles", "pads"]) {
    assert.deepEqual(
      lines[1][key].map((v) => ({ ...v, x: -v.x })),
      lines[0][key],
    );
  }
  for (let s = 0; s <= length; s++) {
    assert.ok(lines[1].cx(s) - lines[0].cx(s) > 10);
    assert.equal(bank(-4, s), bank(4, s));
  }
});
test("each difficulty completes both lanes and banks the last pot", () => {
  for (const mode of Object.keys(disciplines)) {
    for (let lane = 0; lane < 2; lane++) {
      let last = 70;
      for (let level = 0; level < 3; level++) {
        const p = race(rider(lane, mode), (p) => rival(p, level));
        assert.ok(p.finish > 35 && p.finish < last);
        assert.ok(p.score > 0);
        assert.equal(p.pot, 0);
        assert.equal(p.s, length);
        last = p.finish;
      }
    }
  }
});
test("the blue arrow is optional, and can be missed on the wrong side", () => {
  const [a, b] = [0, 1].map((i) =>
    Object.assign(rider(0), { s: 101.94, next: 1, v: 18, x: i ? 2 : -2.1 }),
  );
  for (const p of [a, b]) ride(p, { x: 0, press: {} }, dt, 5);
  assert.ok(a.v > b.v + 2 && a.boost > 0 && !b.boost);
});
test("preload clears the high ring and completed rotations stack with body tricks", () => {
  for (const loaded of [true, false]) {
    let top = 0,
      started = false;
    const p = race(
      rider(0),
      (p) => {
        top = Math.max(top, p.h);
        const tap = !!p.air && !started;
        if (tap) started = true;
        return { a: true, b: loaded && !!p.ramp, press: { x: tap, b: tap } };
      },
      5.6,
    );
    assert.ok(started);
    assert.equal(p.score, loaded ? 620 : 420);
    assert.equal(p.air, 0);
    assert.ok(top > (loaded ? 5 : 3));
  }
});
test("a late press cannot start an impossible rotation or pay for a partial pose", () => {
  const p = race(
    rider(0),
    (p) => ({ a: true, press: { x: p.air > 0.98, b: p.air > 0.98 } }),
    5.3,
  );
  assert.equal(p.score, 0);
  assert.equal(p.crash, 0);
});
test("Double Down risks only unbanked points and rewards a longer streak", () => {
  const p = rider(0, "vault");
  reward(p, 300);
  reward(p, 300);
  assert.equal(p.score, 0);
  assert.equal(p.pot, 705);
  ride(p, { x: 0, press: { y: true } }, dt, 1);
  assert.equal(p.score, 705);
  reward(p, 200);
  Object.assign(p, { s: 91.98, v: 18, x: 2.4, next: 1 });
  ride(p, { x: 0, press: {} }, dt, 6);
  assert.equal(p.score, 705);
  assert.equal(p.pot, 0);
  assert.ok(p.crash);
});
test("riders can clear a log with a hop, brake, and ride on", () => {
  const p = Object.assign(rider(0), { v: 21, s: 155, next: 2, x: -1.8 });
  race(p, (_, i) => ({ press: { b: !i } }), 0.7);
  assert.equal(p.crash, 0);
  assert.ok(p.s > 161);
  race(p, () => ({ yBtn: true }), 2);
  assert.equal(p.v, 0);
  race(p, () => ({ a: true }), 1);
  assert.ok(p.v > 8);
});
test("stress varied steering, trick and braking input across four events", () => {
  let seed = 431;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 48; i++) {
    const p = rider(i % 2, Object.keys(disciplines)[Math.floor(i / 2) % 4]);
    race(p, (p, k) => ({
      a: true,
      x: Math.sin(k / (35 + 2 * i)),
      press: { x: rand() < 0.025, b: rand() < 0.02, y: rand() < 0.01 },
      yBtn: rand() < 0.05,
    }));
    assert.ok(p.finish > 0 && p.finish < 85);
    assert.ok(Math.abs(p.x) < 5 && p.v <= 32 && Number.isFinite(p.score));
  }
});
test("a rider who lines up and loads ramps can beat Club on either trail", () => {
  function takeLine(p) {
    const j = p.line.jumps[p.next];
    const steer = j && Math.abs(j.x - p.x) > 0.5 && j.s - p.s < 28;
    return {
      x: steer ? Math.sign(j.x - p.x) : 0,
      a: true,
      b: !!p.ramp,
      press: {
        x: !!p.ramp && j.s - p.s < 1,
        b: p.air > 0.11 && p.air < 0.13,
        y: p.bet >= 2,
      },
    };
  }
  for (const mode of Object.keys(disciplines)) {
    const lanes = [0, 1].map((i) => race(rider(i, mode), takeLine));
    assert.equal(lanes[0].score, lanes[1].score);
    assert.equal(lanes[0].finish, lanes[1].finish);
    for (const i of [0, 1]) {
      const cpu = race(rider(1 - i, mode), (p) => rival(p, 0));
      assert.ok(lanes[i].finish < cpu.finish);
      assert.ok(lanes[i].score > cpu.score);
    }
  }
});
