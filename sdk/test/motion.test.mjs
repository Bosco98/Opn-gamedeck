import test from "node:test";
import assert from "node:assert/strict";
import { gesture, rotateAxes, getProfile, host, join, MemoryAdapter } from "../dist/index.js";

test("orientation axes follow screen rotation in both landscape directions", () => {
  assert.deepEqual(rotateAxes(0.25, -0.75, 0), { x: 0.25, y: -0.75 });
  assert.deepEqual(rotateAxes(0.25, -0.75, 90), { x: -0.75, y: -0.25 });
  assert.deepEqual(rotateAxes(0.25, -0.75, -90), { x: 0.75, y: 0.25 });
  assert.deepEqual(rotateAxes(0.25, -0.75, 180), { x: -0.25, y: 0.75 });
});
test("angular rates reject missing samples, ignore tremor and cap large movements", () => {
  for (const rate of [null, { alpha: NaN, beta: Infinity }, { beta: 38 }])
    assert.deepEqual(gesture(rate), { spin: 0, swing: 0 });
  assert.deepEqual(gesture({ alpha: -400 }), { spin: -1, swing: 1 });
  assert.ok(gesture({ beta: 180 }).swing > 0.5);
});
test("motion packets survive an OpenControl round trip", async (t) => {
  assert.equal(getProfile("motion").version, 1);
  const adapter = new MemoryAdapter();
  const session = await host({ adapter, controller: "motion", maxPlayers: 1 });
  t.after(() => session.close());
  const pad = await join({
    adapter,
    controller: "motion",
    room: session.code,
    name: "Pad",
    reconnect: false,
  });
  const value = { x: -0.2, y: 0.7, spin: -0.4, swing: 0.72 };
  const read = new Promise((resolve) => session.players[0].on("motion", resolve));
  pad.sendInput("motion", value);
  assert.deepEqual(await read, value);
  pad.leave();
});
