import test from "node:test";
import assert from "node:assert/strict";
import { Scene, PerspectiveCamera } from "three";
import { course } from "./course.js";
import { calendar } from "./festival.js";
import { collect, settle, cutField, cutAt, recordKey } from "./orchardModes.js";

function start(mode, players = 1, circuit = 0) {
  const inputs = Array.from({ length: players }, () => ({
    a: true,
    x: 0,
    y: 0,
    press: {},
  }));
  const camera = new PerspectiveCamera(),
    scene = new Scene();
  const session = { inputs, scene };
  const step = course({
    game: "rally",
    players,
    scene,
    camera,
    inputs,
    entry: { ...calendar(), mode, circuit, laps: 1 },
    fx() {},
    hud() {},
    end(title, detail) {
      session.result = { title, detail };
    },
  });
  session.race = step.race;
  session.run = (until = () => false) => {
    for (let i = 0; i < 2500 && !session.result && !until(step.race.all); i++) {
      step(0.05);
      if (players === 2) step.view(1);
      for (const input of inputs) input.press = {};
    }
    assert.ok(camera.position.toArray().every(Number.isFinite));
  };
  return session;
}
test("Heist triples the edge payout, caps streaks and protects banked points", () => {
  const p = { points: 0, haul: 0, streak: 0 };
  collect(p, 10);
  collect(p, 30);
  assert.equal(settle(p, true), 70);
  for (let i = 0; i < 6; i++) collect(p, 10);
  assert.equal(settle(p, false), 200);
  assert.equal(p.points, 70);
  assert.equal(p.streak, 0);
});
test("Heist starts fairly, banks per seat and spills the unbanked score on contact", () => {
  const s = start("heist", 2);
  const [a, b] = s.race.all;
  s.run(() => a.s >= 47);
  assert.equal(a.haul, 10);
  assert.equal(b.haul, 10);
  s.inputs[0].press.x = true;
  s.run(() => a.s > 51);
  assert.equal(a.points, 10);
  assert.equal(b.points, 0);
  b.x = 6.2;
  s.run(() => b.s > 56);
  assert.equal(b.haul, 0);
  s.run();
  assert.equal(s.result.title, "Player 1 wins");
});
test("Knockout removes one kart per gate and protects both finalists", () => {
  const race = {
    finish: 792,
    elapsed: 0,
    all: Array.from({ length: 8 }, (_, i) => ({ s: 8 - i, root: {} })),
  };
  for (let i = 0; i < 6; i++) {
    race.all[0].s = cutAt(792, i);
    cutField(race, () => {});
    assert.equal(race.survivors, 7 - i);
    assert.equal(race.all[7 - i].out, 8 - i);
  }
  race.all[0].s = 800;
  cutField(race, () => {});
  assert.equal(race.survivors, 2);
});
test("Elimination ends solo and allows the other seat to continue", () => {
  for (const seats of [1, 2]) {
    const s = start("knockout", seats);
    s.inputs[0].a = false;
    s.run(() => s.race.all[0].out);
    assert.equal(s.race.all[0].out, 8);
    if (seats === 2) {
      assert.ok(!s.result);
      s.run();
    }
    assert.ok(s.result);
  }
});
test("Ghost replays a finished run, retains the faster record and separates configurations", () => {
  const first = start("ghost");
  first.run();
  assert.equal(first.result.title, "New best");
  const next = start("ghost");
  const a = next.race.all[0];
  assert.equal(a.best, first.race.all[0].finished);
  next.inputs[0].a = false;
  next.run(() => next.race.elapsed > 0.4);
  next.inputs[0].a = true;
  next.run(() => a.s > 100);
  assert.ok(a.delta > 0.3);
  next.run();
  assert.equal(next.result.title, "Run complete");
  const again = start("ghost");
  assert.equal(again.race.all[0].best, a.best);
  const e = calendar();
  const keys = [
    recordKey(e, 0),
    recordKey(e, 1),
    ...["laps", "circuit", "kart"].map((k) =>
      recordKey({ ...e, [k]: e[k] + 1 }, 0),
    ),
  ];
  assert.equal(new Set(keys).size, 5);
});
test("Ghost run gives the trailing seat a bounded finish window without recording a DNF", () => {
  const s = start("ghost", 2, 2);
  s.inputs[1].a = false;
  s.run();
  assert.match(s.result.detail, /DNF/);
  assert.ok(Math.abs(s.race.elapsed - s.race.all[0].finished - 12) < 0.06);
  assert.equal(s.race.all[1].record, undefined);
});
