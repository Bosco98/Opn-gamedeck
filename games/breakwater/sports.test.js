import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Scene } from "three";
import { archery, disc, golf } from "./precision.js";
import { canoe, wakeboard, powerboat } from "./water.js";
import { bowling, basketball, tennis } from "./courts.js";
import { flight } from "./flight.js";
import { cycling } from "./cycling.js";
import { fencing } from "./fencing.js";

const neutral = {
  x: 0,
  y: 0,
  press: false,
  release: false,
  alt: false,
  a: false,
  b: false,
  swing: 0,
  spin: 0,
  motion: false,
};
function match(make) {
  const camera = new PerspectiveCamera(49, 16 / 9, 0.05, 600),
    results = [],
    notes = [];
  const tick = make({
    scene: new Scene(),
    camera,
    fx() {},
    note(text) {
      notes.push(text);
    },
    finish(score, detail) {
      results.push({ score, detail });
    },
  });
  const preview = tick(0, neutral);
  assert.ok(preview.hint);
  assert.equal(results.length, 0);
  return { tick, camera, results, notes };
}

for (const [name, make] of Object.entries({
  archery,
  disc,
  golf,
  canoe,
  wakeboard,
  powerboat,
  bowling,
  basketball,
  tennis,
  flight,
  cycling,
  fencing,
})) {
  test(name + " has a playable preview, motion input, finite score and fresh replay", () => {
    const { tick, camera, results } = match(make);
    for (let frame = 0; frame < 120 * 125 && !results.length; frame++) {
      const u = {
        ...neutral,
        motion: true,
        swing: frame % 66 === 1 ? 0.72 : 0,
        x: Math.sin(frame / 145) * 0.36,
      };
      if (name === "powerboat") u.a = true;
      const state = tick(1 / 120, u);
      assert.ok(Number.isFinite(state.score));
      if (frame % 120 === 0) assert.ok(camera.position.toArray().every(Number.isFinite));
    }
    assert.equal(results.length, 1);
    assert.ok(Number.isFinite(results[0].score) && results[0].score >= 0);
    assert.ok(results[0].detail);
    const fresh = match(make);
    assert.equal(fresh.tick(0, neutral).score, 0);
  });
}
test("disc release marker tracks pitch", () => {
  const { tick } = match(disc);
  const initial = tick(0, neutral).target;
  for (let i = 0; i < 100; i++) tick(1 / 120, { ...neutral, y: -1 });
  assert.ok(tick(0, neutral).target < initial);
});
test("holding dive cannot repeatedly penalize one wave strike", () => {
  const { tick, notes } = match(flight);
  for (let i = 0; i < 120 * 20; i++) tick(1 / 120, { ...neutral, a: true });
  assert.equal(notes.filter((s) => s.includes("Wave strike")).length, 1);
});

test("a short wrist twist curves the bowl equally at different simulation rates", () => {
  function curve(rate) {
    const { tick } = match(bowling);
    const sample = { ...neutral, motion: true };
    tick(1 / rate, { ...sample, swing: 0.73 });
    let result;
    for (let n = 0; n < rate / 10; n++) result = tick(1 / rate, { ...sample, spin: 0.6 });
    const peak = result.meter;
    for (let n = 0; n < rate / 2; n++) result = tick(1 / rate, sample);
    assert.ok(peak > 0.6 && peak < 0.75);
    assert.ok(Math.abs(result.meter - 0.5) < 0.01);
    return peak;
  }
  assert.ok(Math.abs(curve(60) - curve(120)) < 1e-6);
});
test("holding a tilt keeps golf loft and bowling line fixed, and centering restores both", () => {
  for (const make of [golf, bowling]) {
    const { tick } = match(make);
    const sample = { ...neutral, motion: true, x: 0.4, y: 0.4 };
    const measure = (state) => (make === golf ? state.hint : state.meter);
    const center = measure(tick(1 / 120, neutral));
    const tilted = measure(tick(1 / 120, sample));
    assert.notEqual(center, tilted);
    for (let n = 0; n < 360; n++) assert.equal(measure(tick(1 / 120, sample)), tilted);
    assert.equal(measure(tick(1 / 120, { ...neutral, motion: true })), center);
  }
});

test("cycling rewards alternating pitch and ignores small movements or holding still", () => {
  function ride(pitch) {
    const { tick } = match(cycling);
    let state;
    for (let n = 0; n < 120 * 8; n++)
      state = tick(1 / 120, { ...neutral, motion: true, pedal: pitch(n / 120) });
    return state;
  }
  const steady = ride(() => 1);
  const noise = ride((t) => Math.sin(10 * t) * 0.22);
  const pedaling = ride((t) => 0.75 * Math.sin(2 * Math.PI * t));
  assert.match(pedaling.hint, /60 rpm/);
  assert.ok(pedaling.score > steady.score + 5);
  assert.ok(pedaling.score > noise.score + 5);
});

for (const make of [golf, disc]) {
  test(make.name + " locks without charging, cancels safely and launches once on a short flick", () => {
    const { tick } = match(make);
    const hold = { ...neutral, motion: true, locked: true, flickMode: true };
    for (let frame = 0; frame < 180; frame++) {
      const state = tick(1 / 120, hold);
      assert.match(state.hint, /Aim locked/);
      assert.equal(state.meter, undefined);
    }
    const free = { ...hold, locked: false };
    assert.match(tick(1 / 120, free).hint, /Hold A to lock/);
    tick(1 / 120, { ...free, swing: 0.7 });
    let state;
    for (let n = 0; n < 120 * 9; n++) state = tick(1 / 120, free);
    assert.match(state.stat, /^2\/6/);
    assert.ok(state.score > 0);
  });
}

test("underarm bowling sets hook at release and ignores steering during the roll", () => {
  function roll(spin, steer, power = 0.7) {
    const { tick, camera } = match(bowling);
    const move = { ...neutral, motion: true, flickMode: true };
    tick(1 / 120, { ...move, swing: power, spin });
    for (let i = 0; i < 180; i++) tick(1 / 120, { ...move, x: steer, spin: -spin });
    return camera.position.clone();
  }
  assert.equal(roll(0, 1).x, 0);
  assert.ok(roll(-0.6, 1).x < 0);
  assert.ok(roll(0.6, -1).x > 0);
  assert.ok(roll(0, 0, 0.9).z < roll(0, 0, 0.45).z);
});

test("paddle direction chooses corner, brush changes the return and early swings miss", () => {
  function play(sweep, spin, frame = 205) {
    const { tick, notes } = match(tennis);
    const tracking = { ...neutral, motion: true, flickMode: true, x: 0.24 / 0.95 };
    let state;
    for (let n = 0; n < 240; n++) {
      state = tick(1 / 120, n === frame ? { ...tracking, swing: 0.75, sweep, spin } : tracking);
    }
    return { score: state.score, notes };
  }
  const left = play(-1, 0.6),
    right = play(1, -0.6);
  assert.ok(left.score > right.score && right.score > 0);
  assert.match(left.notes.join(" "), /Topspin/);
  assert.match(right.notes.join(" "), /Backspin/);
  assert.equal(play(-1, 0.6, 120).score, 0);
});
