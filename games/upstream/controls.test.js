import test from "node:test";
import assert from "node:assert/strict";
import { controls } from "./controls.js";

for (const [title, action] of Object.entries({
  aurelia: "Space",
  fjordrush: "Space",
  rolling: "KeyZ",
  gforce: "Space",
  splotch: "MouseLeft",
})) {
  test(title + " releases menu, held actions and movement on disconnect", () => {
    const events = [];
    const c = controls(title, (...e) => events.push(e));
    c.onInput(0, "buttonDown", { button: "a" });
    c.setMenu(false);
    c.onInput(0, "move", { x: -1, y: 0 });
    c.onInput(0, "buttonDown", { button: "a" });
    c.onInput(0, "buttonDown", { button: "a" });
    c.onLeave(0);
    assert.deepEqual(events.slice(0, 2), [
      [0, "Enter", true],
      [0, "Enter", false],
    ]);
    assert.deepEqual(
      events.filter((e) => e[1] === action),
      [
        [0, action, true],
        [0, action, false],
      ],
    );
    assert.equal(events.length, 6);
    assert.equal(events[2][1], events[4][1]);
    assert.equal(events[4][2], false);
  });
}
test("Fjordrush keeps local jump controls separate", () => {
  const events = [];
  const c = controls("fjordrush", (...e) => events.push(e));
  c.setMenu(false);
  for (const i of [0, 1]) c.onInput(i, "buttonDown", { button: "a" });
  assert.deepEqual(events, [
    [0, "Space", true],
    [1, "Enter", true],
  ]);
});
test("Splotch selects one element without changing another seat's attack", () => {
  const events = [];
  const c = controls("splotch", (...e) => events.push(e));
  c.setMenu(false);
  c.onInput(0, "select");
  for (const i of [0, 1, 0]) {
    c.onInput(i, "buttonDown", { button: "b" });
    c.onInput(i, "buttonUp", { button: "b" });
  }
  assert.deepEqual(
    events.filter((e) => e[2]),
    [
      [0, "Digit2", true],
      [1, "MouseRight", true],
      [0, "MouseRight", true],
    ],
  );
});
test("G-Force releases slide on menu transition and supports a double tap", () => {
  const events = [];
  const c = controls("gforce", (...e) => events.push(e));
  const slide = (down) => c.onInput(0, "slide", { side: "left", down });
  slide(true);
  c.setMenu(false);
  slide(true);
  slide(false);
  slide(true);
  c.setMenu(true);
  assert.deepEqual(
    events,
    [true, false, true, false].map((v) => [0, "KeyQ", v]),
  );
});
