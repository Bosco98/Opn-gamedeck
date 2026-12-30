import test from "node:test";
import assert from "node:assert/strict";
import { Scene, PerspectiveCamera } from "three";
import { flight } from "./flight.js";

function glide(rate = 120) {
  const scene = new Scene(),
    notes = [],
    results = [];
  const tick = flight({
    scene,
    camera: new PerspectiveCamera(),
    fx() {},
    note(s) {
      notes.push(s);
    },
    finish(s) {
      results.push(s);
    },
  });
  const plane = scene.children[0];
  let seq = 0;
  function fly(seconds, x, y, practice = false) {
    let state;
    for (let i = 0; i < Math.round(seconds * rate); i++) {
      state = tick(1 / rate, { x, y, practice, pose: { seq: ++seq } });
    }
    return state;
  }
  return { notes, results, fly, plane };
}

test("gliding practice ignores jitters and allows a slow self-paced lesson", () => {
  const { fly, plane, notes, results } = glide();
  assert.equal(fly(0.05, 1, 0, true).drill, undefined);
  assert.equal(fly(1, -0.4, 0, true).drill, "bank");
  assert.ok(plane.position.x < 0);
  assert.equal(fly(65, 0, 0.6, true).drill, "dive");
  assert.equal(fly(2, 0, -0.5, true).drill, "climb");
  assert.ok(plane.position.y > 10);
  assert.deepEqual(notes, []);
  assert.deepEqual(results, []);
});

test("dives build momentum, excessive climb stalls, lowering the nose restores control", () => {
  const { fly, notes, plane } = glide();
  const speed = (state) => Number(state.stat.match(/(\d+) km/)[1]);
  const dive = speed(fly(0.65, 0, 0.72));
  assert.ok(dive > 72);
  assert.ok(speed(fly(0.65, 0, -0.6)) < dive);
  assert.match(fly(2.2, 0, -1).hint, /recover/);
  const y = plane.position.y;
  fly(1, 0, -1);
  assert.ok(plane.position.y < y);
  fly(1.2, 0, 0.45);
  assert.equal(notes.filter((n) => n.startsWith("Stall")).length, 1);
  assert.ok(notes.includes("Recovered"));
});

test("thermal circles replenish height and return to the course at 30 and 120 Hz", () => {
  for (const rate of [30, 120]) {
    const { fly, notes, plane, results } = glide(rate);
    for (let n = 0; n < rate * 10 && !notes.some((s) => s.startsWith("Thermal")); n++) {
      const x = (8 - plane.position.x) / 10;
      const y = (plane.position.y - 19.8) / 10;
      fly(1 / rate, x, y);
    }
    assert.ok(notes.some((s) => s.startsWith("Thermal")));
    fly(0.06, -1, 0);
    assert.ok(!notes.includes("Riding the thermal"), "a brief twitch should not start a circle");
    fly(0.32, -1, 0);
    assert.ok(notes.includes("Riding the thermal"));
    const y = plane.position.y;
    const exit = fly(3.5, 0, 0);
    assert.ok(plane.position.y > y);
    assert.doesNotMatch(exit.hint, /Circling/);
    for (let i = 0; i < rate * 65 && !results.length; i++) fly(1 / rate, 0, 0);
    assert.equal(results.length, 1);
  }
});
