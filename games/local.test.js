import test from "node:test";
import assert from "node:assert/strict";
import { localControls } from "./local.js";

function setup(t, game) {
  const window = new EventTarget(),
    document = new EventTarget(),
    log = [];
  Object.assign(globalThis, { window, document });
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const local = localControls(
    game,
    {
      onInput: (slot, event, data) => log.push([slot, event, data]),
      onJoin: (slot) => log.push([slot, "join"]),
      onLeave: (slot) => log.push([slot, "leave"]),
    },
    () => true,
  );
  const states = new Map();
  function pad(index, buttons = [], x = 0, left = false) {
    const last = states.get(index) ?? { buttons: [], x: 0, y: 0 };
    const now = { buttons: Array.from({ length: 17 }, (_, i) => buttons[i] || 0), x, y: 0 };
    states.set(index, now);
    window.dispatchEvent(new CustomEvent("deck-pad", { detail: { index, now, last, left } }));
  }
  function mouse(type, button) {
    document.closest = () => null;
    document.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { button }));
  }
  return { window, mouse, pad, log, local };
}
test("gamepad edges do not repeat and release on unplug", (t) => {
  const { pad, log } = setup(t, "fighter");
  pad(4, [1]);
  pad(4, [1], 0.7);
  assert.equal(log.filter(([, e]) => e === "buttonDown").length, 1);
  assert.deepEqual(log.at(-1), [0, "move", { x: 0.7, y: 0 }]);
  pad(4, [], 0, true);
  assert.deepEqual(log.at(-1), [0, "leave"]);
  assert.ok(log.some(([, e, d]) => e === "buttonUp" && d.button === "a"));
});
test("phone and gamepad occupy separate slots and a third pad is ignored", (t) => {
  const { local, pad, log } = setup(t, "platformer");
  local.phoneJoin(0);
  pad(1, [1]);
  pad(2, [1]);
  assert.deepEqual(log, [
    [1, "join"],
    [1, "buttonDown", { button: "a" }],
  ]);
});
test("racing preserves analog triggers and one paddle edge", (t) => {
  const { pad, log } = setup(t, "racing");
  pad(0, { 5: 1, 7: 0.62 }, -0.41);
  pad(0, { 5: 1, 7: 0.62 }, -0.2);
  assert.ok(log.some(([, e, d]) => e === "trigger" && d.value === 0.62 && d.side === "right"));
  assert.equal(log.filter(([, e]) => e === "shift").length, 1);
  assert.deepEqual(log.at(-1), [0, "tilt", { value: -0.2 }]);
});
test("mouse controls are opt-in and release gas and drift on blur", (t) => {
  const { window, mouse, log } = setup(t, "racing");
  mouse("mousedown", 0);
  assert.equal(log.length, 0);
  window.dispatchEvent(new CustomEvent("deck-mouse", { detail: true }));
  mouse("mousedown", 0);
  mouse("mousedown", 2);
  assert.deepEqual(log.at(-1), [0, "buttonDown", { button: "b" }]);
  window.dispatchEvent(new Event("blur"));
  assert.equal(log.filter(([, e, d]) => e === "trigger" && d.side === "right").at(-1)[2].value, 0);
  assert.deepEqual(log.at(-2), [0, "buttonUp", { button: "b" }]);
});
