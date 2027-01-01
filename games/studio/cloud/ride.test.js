import test from "node:test";
import assert from "node:assert/strict";
import { trial, gates, distance } from "./ride.ts";

function simulate(routes) {
  const { state, tick } = trial(routes.length);
  for (let i = 0; i < 120 * 110 && !state.result; i++) {
    const inputs = state.riders.map((p, index) => {
      const g = gates[p.next],
        vault = routes[index] === "vault";
      const x = g ? g.side * (vault ? 1 : -1) * 1.9 : 0;
      return {
        x: Math.max(-1, Math.min(1, (x - p.x) * 0.9)),
        y: 0,
        a: routes[index] !== "idle",
        xBtn: vault,
        yBtn: false,
        press: { b: vault && g && g.s - p.s < p.v * 0.37 && !p.air },
      };
    });
    tick(inputs, 1 / 120);
  }
  return state;
}
test("Jade gates alone give enough time to finish without tucking", () => {
  const s = simulate(["safe"]);
  assert.equal(s.result, "Clear sky");
  assert.equal(s.riders[0].bonus, gates.length);
  assert.equal(s.riders[0].s, distance);
});
test("A timed vault earns extra time and speed", () => {
  const s = simulate(["vault"]);
  assert.equal(s.riders[0].streak, gates.length);
  assert.equal(s.riders[0].bonus, 3 * gates.length);
  assert.ok(s.time < simulate(["safe"]).time);
});
test("Each rider adds half time and both must finish", () => {
  const s = simulate(["safe", "vault"]);
  assert.equal(s.result, "Clear sky");
  assert.deepEqual(
    s.riders.map((p) => p.bonus),
    [7.5, 22.5],
  );
  assert.equal(s.time, s.riders[0].finished);
  assert.equal(simulate(["idle", "vault"]).result, "Time up");
});
test("Clipping a barrier costs speed without stopping or awarding time", () => {
  const { state, tick } = trial(1),
    p = state.riders[0];
  Object.assign(p, { x: 2, s: 43.99, v: 18 });
  tick([{ x: 0, y: 0, press: {} }], 1 / 120);
  assert.equal(p.notice, "Clipped");
  assert.ok(p.v > 12 && p.v < 15);
  assert.equal(p.bonus, 0);
  assert.equal(trial(1).state.riders[0].next, 0);
});
