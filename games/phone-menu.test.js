import test from "node:test";
import assert from "node:assert/strict";
import { menuBridge } from "./phone-menu.js";

test("a delayed tap cannot confirm a different menu or another player's choice", () => {
  const views = [];
  const player = { index: 0, send: (_, data) => views.push(data) };
  const second = { ...player, index: 1 };
  let phase = "start";
  const menus = menuBridge(
    "demo",
    () =>
      phase === "play"
        ? null
        : {
            title: phase,
            actions: [["OK", () => (phase = "play")]],
          },
    () => (phase = "paused"),
  );
  menus.sync(player);
  menus.sync(player);
  assert.equal(views.length, 1);
  const tap = { ...views[0], index: 0 };
  menus.sync(second);
  menus.handle(second, tap);
  assert.equal(phase, "start");
  phase = "settings";
  menus.handle(player, tap);
  assert.equal(phase, "settings");
  menus.handle(player, { ...views.at(-1), index: 0 });
  assert.equal(phase, "play");
  const pause = { ...views.at(-1), index: -1 };
  menus.handle(player, pause);
  menus.handle(player, pause);
  assert.equal(phase, "paused");
});
