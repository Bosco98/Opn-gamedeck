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

test("nitro adds immediate speed, release stops the burn and quick taps cannot reset the kick", () => {
  const [boost, normal] = grid();
  for (const c of [boost, normal]) {
    c.speed = 20;
    c.gear = 3;
    for (let i = 0; i < 24; i++) {
      nitro(c, { boost: c === boost }, tick);
      integrateCar(c, gas, flat, tick);
    }
  }
  assert.ok(boost.speed - normal.speed > 6);
  const charge = boost.charge,
    kick = boost.kick;
  nitro(boost, gas, tick);
  assert.equal(boost.boost, 0);
  assert.equal(boost.charge, charge);
  nitro(boost, { boost: true }, tick);
  assert.ok(boost.kick < kick);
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
