import test from "node:test";
import assert from "node:assert/strict";
import { steerLock } from "./handling.js";
import { Race, modes } from "./events.js";
import { selectRoute, bend, grid, step, rank, track, length, pads } from "./circuit.js";

const dt = 1 / 120;
const throttle = { turn: 0, gas: 1, brake: 0, boost: false };

test("each racer has a distinct place on the grid and after tied finishes", () => {
  const cars = grid();
  const positions = () => cars.map((car) => rank(car, cars));
  assert.deepEqual(positions(), [5, 6, 3, 4, 1, 2]);
  cars[0].finish = cars[1].finish = 42;
  assert.deepEqual(positions(), [1, 2, 5, 6, 3, 4]);
});

test("road position and direction are continuous at the finish line", () => {
  const start = track(0, 2),
    end = track(length, 2);
  assert.ok(start.p.distanceTo(end.p) < 1e-6);
  assert.ok(start.dir.dot(end.dir) > 0.9999);
});

test("drafting charges faster and a single pad crossing grants only one bonus", () => {
  const cars = grid();
  const c = cars[0];
  step(cars, [throttle], dt, dt);
  assert.ok(c.slip);
  assert.ok(c.charge > 60 + dt * 20);
  [c.distance, c.lane] = pads[0];
  c.charge = 0;
  for (let i = 1; i < 10; i++) step(cars, [throttle], dt * i, dt);
  assert.ok(c.boost > 1);
  assert.ok(c.charge >= 35 && c.charge < 36);
});

test("two players can accelerate, steer and brake independently", () => {
  const cars = grid();
  for (let i = 1; i <= 120; i++)
    step(
      cars,
      [
        { ...throttle, turn: -1 },
        { ...throttle, turn: 1 },
      ],
      i * dt,
      dt,
    );
  assert.ok(cars[0].lane < -3 && cars[1].lane > 3);
  for (let i = 121; i <= 180; i++) step(cars, [throttle, { ...throttle, gas: 0, brake: 1 }], i * dt, dt);
  assert.ok(cars[0].speed > 0);
  assert.equal(cars[1].speed, 0);
});

test("steering can beat the field over two laps, throttle alone loses", () => {
  for (const steer of [true, false]) {
    const cars = grid(),
      player = cars[0];
    let input = throttle;
    for (let i = 1; i <= 120 * 65 && !player.finish; i++) {
      if (steer && i % 18 === 0) input = driver(player);
      step(cars, [input], i * dt, dt);
    }
    assert.equal(rank(player, cars), steer ? 1 : 6);
    if (steer) assert.ok(player.finish > 0 && player.distance >= length * 2);
  }
});

test("a close pass earns charge once per rival per lap, contact cancels it", () => {
  const cars = grid().slice(0, 2);
  const [driver, rival] = cars;
  function overtake(lap, separation) {
    Object.assign(driver, { distance: lap * length + 10, lane: -1, speed: 45, charge: 0 });
    Object.assign(rival, { distance: driver.distance + 0.1, lane: driver.lane + separation, speed: 25 });
    step(cars, [throttle, throttle], 5, dt);
    return Math.floor(driver.charge);
  }
  assert.equal(overtake(0, 3), 15);
  assert.equal(overtake(0, 3), 0);
  assert.equal(overtake(1, 5), 0);
  assert.equal(overtake(1, 3), 15);
  driver.passed.clear();
  assert.equal(overtake(1, 2), 0);
  assert.equal(overtake(1, 3), 0);
});

test("a glancing scrape preserves momentum, a square impact slows the car", () => {
  for (const offset of [0, 1.8]) {
    const cars = grid().slice(0, 2);
    Object.assign(cars[0], { speed: 40, lane: 0 });
    Object.assign(cars[1], { speed: 30, lane: offset, distance: 4.6 });
    step(cars, [throttle, throttle], 1, dt);
    assert.ok(cars[0].contact > 0);
    assert.equal(cars[0].speed > 39, offset > 0);
    assert.ok(Math.abs(cars[0].lane - cars[1].lane) >= 2.3);
  }
});

function driver(player) {
  const { distance, speed, heading, travel, lane } = player;
  const curve = bend(distance + speed * 0.21);
  const sharp = Math.max(Math.abs(curve), Math.abs(bend(distance + 22)), Math.abs(bend(distance + 11)));
  const brake = Number(speed > Math.sqrt(32 / Math.max(0.001, sharp)) + 1);
  const wheel =
    (curve * (2.86 + speed * speed * 0.0014) +
      0.68 * (-lane / Math.max(13, speed * 0.55) - travel) -
      0.48 * (heading - travel)) /
    steerLock(speed);
  const turn = Math.abs(wheel) > 0.43 ? Math.sign(wheel) : 0;
  const boost = !brake && sharp < 0.008 && player.charge > 25;
  return { ...throttle, turn, brake, boost };
}
test("each course loops and times twelve sectors against the saved record", () => {
  try {
    for (const route of [1, 2, 0]) {
      selectRoute(route);
      assert.ok(track(0).p.distanceTo(track(length).p) < 1e-6);
      const race = new Race(modes[2], 1);
      const c = race.cars[0];
      c.personal = [1, 2, 3, 4];
      let input = throttle;
      for (let i = 0; !race.done && race.time < 200; i++) {
        if (i % 12 === 0) input = driver(c);
        race.advance([input]);
      }
      assert.ok(race.done);
      assert.equal(c.sector, 12);
      assert.equal(c.lapTimes.length, 3);
      assert.equal(c.bestLap, Math.min(...c.lapTimes));
      assert.equal(c.personal[3], 4);
      assert.ok(Math.abs(c.lapTimes.reduce((a, b) => a + b) - c.finish) < 0.001);
    }
  } finally {
    selectRoute(0);
  }
});
