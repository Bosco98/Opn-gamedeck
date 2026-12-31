import assert from "node:assert/strict";
import test from "node:test";
import { createCourse } from "./src/rush/course.js";
import { createRace, stepRace } from "./src/rush/race.js";

test("Fjordrush completes local split screen, including crash recovery", () => {
  const course = createCourse(15);
  const race = createRace(course, [{ id: 1 }, { id: 2 }]);
  const inputs = new Map();
  while (race.time < 60 && race.riders.some((r) => r.finish === null)) {
    stepRace(race, inputs);
  }
  assert.ok(race.riders.some((r) => r.stats.fall > 0));
  for (const r of race.riders) {
    assert.ok(r.finish > 0 && r.finish < 60000);
    assert.ok(r.s >= course.length);
  }
});

test("Fjordrush only applies the jump to the requesting skier", () => {
  const race = createRace(createCourse(15), [{ id: 1, start: -0.18 }, { id: 2, start: 0.18 }]);
  for (let i = 0; i < 60; i++) stepRace(race, new Map());
  stepRace(race, new Map([[2, { jump: true }]]));
  assert.equal(race.riders[0].air, 0);
  assert.ok(race.riders[1].air > 0);
});
