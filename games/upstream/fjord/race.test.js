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
  const race = createRace(createCourse(15), [
    { id: 1, start: -0.18 },
    { id: 2, start: 0.18 },
  ]);
  for (let i = 0; i < 60; i++) stepRace(race, new Map());
  stepRace(race, new Map([[2, { jump: true }]]));
  assert.equal(race.riders[0].air, 0);
  assert.ok(race.riders[1].air > 0);
});

import { eventState, gold, judge, lift, medal } from "./crown.ts";
function run(strategy) {
  const course = createCourse(15),
    race = createRace(course, [{ id: 1 }]);
  const gates = course.sections.filter((g) => g.kind === "gate"),
    card = eventState(),
    p = race.riders[0];
  for (let i = 0; i < 3600 && p.finish === null; i++) {
    const g = gates[card.next],
      aim = g && g.s - p.s < 95 ? gold(g, card.next) : course.line(p.s + 8);
    const before = p.hopTick;
    stepRace(
      race,
      new Map([
        [
          1,
          {
            steer: strategy === "line" ? Math.sign(aim - p.x - p.vx * 0.43) : 0,
            jump:
              strategy === "spam" ||
              (strategy === "line" && g && g.s - p.s < p.v * 0.5 && g.s > p.s),
          },
        ],
      ]),
    );
    lift(p, before);
    judge(card, p, gates, race.time);
  }
  assert.ok(p.finish > 0);
  return card;
}
test("Fjordrush can reach gold on the actual course, while coasting and repeated jumps cannot", () => {
  const card = run("line");
  assert.equal(card.crowns, 5);
  assert.equal(medal(card.score), "Gold");
  assert.equal(run("idle").landings, 0);
  assert.notEqual(medal(run("spam").score), "Gold");
});
test("A missed landing resets the streak and recovery cannot farm the same gate", () => {
  const gates = [{ x: 0, s: 10, width: 5 }],
    card = eventState();
  const p = { x: 2.8, s: 10, air: 1, hopLaunch: 1, fall: 0, finish: null };
  judge(card, p, gates, 1);
  assert.equal(card.chain, 1);
  judge(card, { ...p, s: 18, fall: 1 }, gates, 2);
  judge(card, { ...p, s: 2, air: 0 }, gates, 3);
  judge(card, p, gates, 4);
  assert.equal(card.chain, 0);
  assert.equal(card.score, 150);
  assert.equal(card.landings, 0);
});
test("Landing points can be claimed once per sector and are isolated by seat", () => {
  const a = eventState(),
    b = eventState();
  for (const s of [1, 20]) {
    const p = { s, x: 0, air: 1, hopLaunch: 1, fall: 0, finish: null };
    judge(a, p, [], s);
    judge(a, { ...p, s: s + 10, air: 0, hopLaunch: 0 }, [], s + 1);
  }
  assert.equal(a.landings, 1);
  assert.equal(a.score, 25);
  assert.equal(b.score, 0);
});
