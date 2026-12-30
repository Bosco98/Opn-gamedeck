import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Scene } from "three";
import { powerboat } from "./water.js";

function race(rate = 120) {
  const camera = new PerspectiveCamera(),
    notes = [];
  const tick = powerboat({
    scene: new Scene(),
    camera,
    note(message) {
      notes.push(message);
    },
    fx() {},
    finish() {},
  });
  function drive(frames, pitch = 0, x = 0) {
    let hud;
    for (let n = 0; n < frames; n++) hud = tick(1 / rate, { x, y: 0, pose: { pitch } });
    return hud;
  }
  return { camera, notes, drive };
}

test("powerboat uses proportional throttle, slide and a deliberate pull to brake", () => {
  const fast = race(),
    slow = race();
  assert.equal(fast.drive(30, 1).meter, 0);
  assert.equal(fast.drive(4, 15).drill, undefined);
  const gas = fast.drive(120, 15);
  assert.equal(gas.drill, "gas");
  assert.ok(gas.meter > slow.drive(124, 8).meter * 1.8);
  assert.equal(fast.drive(48, 15, 0.65).drill, "turn");
  const position = fast.camera.position.x;
  const brake = fast.drive(48, -10);
  assert.equal(brake.drill, "brake");
  assert.ok(brake.meter < gas.meter * 0.6);
  assert.ok(fast.camera.position.x > position);
});

test("wave rewards a timed pull followed by level flight", () => {
  for (const rate of [30, 120]) {
    const boat = race(rate);
    for (let n = 0; n < 5 * rate; n++) {
      if (boat.drive(1, 15).hint.includes("lift the bow")) break;
    }
    // Delay a fraction after the cue before lifting the bow.
    boat.drive(Math.round(rate * 0.3), 15);
    boat.drive(Math.round(rate * 0.27), -10);
    boat.drive(rate * 2);
    assert.ok(boat.notes.includes("Soft landing +75"));
  }
});

test("responding to the wave cue immediately still jumps, and a hard bank spoils the landing", () => {
  const boat = race();
  for (let n = 0; n < 600; n++) {
    if (boat.drive(1, 15).hint.includes("lift the bow")) break;
  }
  boat.drive(20, -10);
  boat.drive(240, 0, 0.75);
  assert.ok(boat.notes.includes("Rough landing"));
});
