import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Scene } from "three";
import { cycling } from "./cycling.js";

function race(landscape = false) {
  let seq = 0;
  const tick = cycling({
    scene: new Scene(),
    camera: new PerspectiveCamera(),
    fx() {},
    note() {},
    finish() {},
  });
  const drills = [];
  function ride(ticks, position = 0, extra = {}) {
    const pose = { pitch: landscape ? 0 : position, yaw: landscape ? position : 0, landscape };
    let hud;
    for (let n = 0; n < ticks; n++) {
      hud = tick(1 / 120, { motion: true, x: 0, pose: { ...pose, seq: ++seq }, ...extra });
      if (hud.drill) drills.push(hud.drill);
    }
    return hud;
  }
  return { ride, drills };
}

for (const landscape of [true, false]) {
  test("cycling drills with " + (landscape ? "handlebars" : "one hand"), () => {
    const { ride, drills } = race(landscape);
    ride(60, 9);
    assert.match(ride(60, -9).hint, /60 rpm/);
    ride(32, 9);
    ride(32, -9);
    ride(32, 9);
    assert.match(ride(32, -9).hint, /Sprint/);
    assert.match(ride(120).hint, /Coast/);
    assert.deepEqual(drills, ["pedal", "pedal", "pedal", "pedal", "sprint", "coast"]);
  });
}

test("a sustained tuck reduces drag without adding pedal beats", () => {
  const { ride, drills } = race();
  ride(60, 8);
  ride(60, -8);
  assert.match(ride(600, 16).stat, /Tuck/);
  assert.deepEqual(drills, ["pedal", "pedal", "coast"]);
});

test("A selects the gear when cycling with sensors", () => {
  const { ride } = race();
  for (const gear of ["Low", "High", "Auto"]) {
    assert.match(ride(1, 0, { press: true }).stat, new RegExp(gear));
    ride(30);
  }
});
