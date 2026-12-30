import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as flush } from "node:timers/promises";
import { MemoryAdapter, OpenControl } from "@bosco98/opencontrol-sdk";
import { bindPlayers } from "../runtime.js";

for (const [controller, event, data] of [
  ["classic", "move", { x: -1, y: 0 }],
  ["tilt", "trigger", { side: "right", value: 1 }],
  ["motion", "motion", { x: 0.1, y: -0.3, swing: 0.8, spin: -0.5 }],
]) {
  test(controller + " preserves slots, releases held input and handles replacement", async (t) => {
    const adapter = new MemoryAdapter();
    const host = await OpenControl.host({ controller, adapter, maxPlayers: 2 });
    t.after(() => host.close());
    const join = (name) => OpenControl.join({ room: host.code, controller, adapter, name });
    const first = await join("First");
    const log = [];
    bindPlayers(host, {
      onJoin: (slot, name) => log.push(["join", slot, name]),
      onLeave: (slot) => log.push(["leave", slot]),
      onInput: (...args) => log.push(args),
    });
    const second = await join("Second");
    await assert.rejects(join("Excess"), /full/);
    second.sendInput(event, data);
    await flush();
    first.leave();
    await flush();
    const third = await join("Third");
    third.sendInput(event, data);
    await flush();
    second.leave();
    third.leave();
    await flush();
    assert.deepEqual(log, [
      ["join", 0, "First"],
      ["join", 1, "Second"],
      [1, event, data],
      ["leave", 0],
      ["join", 0, "Third"],
      [0, event, data],
      ["leave", 1],
      ["leave", 0],
    ]);
  });
}

test("reconnect restores one input listener to the same slot", async (t) => {
  const adapter = new MemoryAdapter();
  const controller = "classic";
  const host = await OpenControl.host({ adapter, controller });
  t.after(() => host.close());
  const log = [];
  bindPlayers(host, {
    onJoin: (slot) => log.push("join " + slot),
    onLeave: (slot) => log.push("leave " + slot),
    onInput: (slot, event) => log.push(event + " " + slot),
  });
  const phone = await OpenControl.join({ adapter, controller, room: host.code });
  host.players[0].connection.close();
  await flush();
  assert.equal(phone.status, "connected");
  phone.sendInput("buttonDown", { button: "a" });
  await flush();
  phone.leave();
  await flush();
  assert.deepEqual(log, ["join 0", "leave 0", "join 0", "buttonDown 0", "leave 0"]);
});
