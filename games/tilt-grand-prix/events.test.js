import test from "node:test";
import assert from "node:assert/strict";
import { Race, modes, tick } from "./events.js";
import { grid } from "./circuit.js";
import { gearbox, nitro } from "./gearbox.js";
import { integrateCar } from "./handling.js";

const gas = { gas: 1, brake: 0, turn: 0 };
const flat = { curve: 0, grade: 0, wet: false };

test("a paddle moves one ratio, manual holds it and an unsafe downshift is refused", () => {
  const c = grid()[0];
  const manual = { manual: true };
  gearbox(c, { ...manual, shift: 1 }, tick);
  for (let i = 0; i < 120; i++) gearbox(c, manual, tick);
  assert.equal(c.gear, 2);
  c.speed = 23;
  gearbox(c, { ...manual, shift: -1 }, tick);
  assert.equal(c.gear, 2);
  assert.ok(c.rejected > 0);
  c.speed = 14;
  gearbox(c, { ...manual, shift: -1 }, tick);
  assert.equal(c.gear, 1);
});

test("automatic boost waits for clear road, ramps up and cuts on braking", () => {
  const [boost, normal] = grid();
  for (const c of [boost, normal]) {
    c.speed = 31;
    c.gear = 3;
    c.charge = 90;
    nitro(c, gas, tick, false);
    assert.equal(c.boost, 0);
    assert.equal(c.charge, 90);
    for (let i = 0; i < 60; i++) {
      nitro(c, gas, tick, c === boost);
      if (!i) assert.ok(c.boost < 0.03);
      integrateCar(c, gas, flat, tick);
    }
  }
  assert.ok(boost.speed - normal.speed > 2 && boost.speed - normal.speed < 4);
  assert.equal(boost.charge, 40);
  nitro(boost, { ...gas, brake: 1 }, tick, true);
  assert.equal(boost.boost, 0);
  assert.ok(boost.burst > 0);
  nitro(boost, gas, tick, true);
  assert.equal(boost.boost, 0);
});

test("rail contact preserves steering, a light brush gives no crash flash", () => {
  for (const travel of [0.035, 0.55]) {
    const car = grid()[0];
    Object.assign(car, { lane: 7.9, travel, heading: travel, speed: 46, gear: 4 });
    integrateCar(car, gas, flat, tick);
    assert.equal(car.travel, 0);
    assert.ok(car.speed > 39.8);
    assert.equal(!!car.flash, travel > 0.1);
    for (let i = 0; i < 35; i++) integrateCar(car, { ...gas, turn: -1 }, flat, tick);
    assert.ok(car.lane < 7.4 && car.speed > 37);
  }
});

test("boost leaves steering and rear grip unchanged", () => {
  const [a, b] = grid();
  for (const c of [a, b]) {
    Object.assign(c, { speed: 40, gear: 4, heading: 0.15, travel: 0.03, boost: Number(c === b) });
    integrateCar(c, { ...gas, turn: 1 }, flat, tick);
  }
  assert.equal(a.yaw, b.yaw);
  assert.equal(a.travel, b.travel);
});

test("a drift rotates the nose ahead of the travel direction, then grip returns", () => {
  const c = grid()[0];
  c.speed = 32;
  c.gear = 3;
  for (let i = 0; i < 40; i++) integrateCar(c, { ...gas, turn: 1, drift: true }, flat, tick);
  const slip = c.heading - c.travel;
  assert.ok(slip > 0.05);
  for (let i = 0; i < 30; i++) integrateCar(c, gas, flat, tick);
  assert.ok(c.skid < slip);
  assert.equal(c.flash, 0);
});

test("a timed launch beats holding the gas through the countdown", () => {
  const race = new Race(modes[2], 2);
  while (race.time <= 0) race.advance([gas, race.time > -0.3 ? gas : { ...gas, gas: 0 }]);
  const [a, b] = race.cars;
  assert.ok(b.speed > a.speed + 6);
  assert.equal(b.contact, 0);
  assert.equal(b.slip, false);
});

test("knockout removes one driver at a time and stops after both players go out", () => {
  const race = new Race(modes[1], 2);
  const idle = { ...gas, gas: 0 };
  while (!race.done && race.time < 56) race.advance([idle, idle]);
  assert.deepEqual(
    race.cars
      .slice(0, 2)
      .map((c) => c.out)
      .sort(),
    [5, 6],
  );
  assert.ok(race.done && Math.abs(race.time - 25) < 0.01);
});
