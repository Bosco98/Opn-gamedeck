import test from "node:test";
import assert from "node:assert/strict";
import { gesture } from "./golf-gesture.js";

function player(hz = 60) {
  const swing = gesture();
  let seq = 0;
  return (back, roll = 0, input = {}, fresh = true) =>
    swing(
      1 / hz,
      {
        pose: { pitch: 8 - back, roll: 6 + roll, seq: fresh ? ++seq : seq },
        a: true,
        ...input,
      },
      0.6,
    );
}

test("golf requires backswing and follow-through, then locks out a second hit", () => {
  const play = player();
  for (const b of [0, -14, 2, 6, -4, 5]) assert.equal(play(b).fire, false);
  assert.equal(play(9).drill, "back");
  for (const b of [12, 16, 16, 12, 8, 4, 0]) assert.equal(play(b).fire, false);
  assert.equal(play(-3).drill, "strike");
  for (const b of [18, 12, -5]) assert.equal(play(b).fire, false);
});

test("golf swing length controls power and roll sets curve relative to address", () => {
  function shot(peak, roll) {
    const play = player();
    play(0);
    play(peak);
    for (let b = peak - 2; b > -2; b -= 2) play(b);
    return play(-3, roll);
  }
  const short = shot(8, -14),
    mid = shot(20, 2),
    long = shot(29, 14);
  assert.ok(short.power < mid.power && mid.power < long.power);
  assert.ok(short.curve < 0 && mid.curve === 0 && long.curve > 0);
});

test("golf rejects slow resets, cancelled strokes and sensor gaps", () => {
  const slow = player();
  slow(0);
  for (let b = 15; b >= -3; b -= 0.4) assert.equal(slow(b).fire, false);
  for (const input of [{ a: false }, { cancel: true }, { alt: true }]) {
    const play = player();
    play(0);
    play(18);
    play(6, 0, input);
    assert.equal(play(-4).fire, false);
  }
  const gap = player();
  gap(0);
  gap(18);
  for (let i = 0; i < 20; i++) gap(18, 0, {}, false);
  assert.equal(gap(-4).fire, false);
});

test("golf does not fire on a single stray orientation sample", () => {
  const play = player();
  play(0);
  play(10);
  assert.equal(play(-3).fire, false);
});

test("golf produces one hit with 30 Hz and 60 Hz sensor updates at 120 Hz physics", () => {
  for (const every of [2, 4]) {
    const play = player(120);
    const drills = [];
    let back;
    for (let i = 0; i < 100; i++) {
      if (i % every === 0) back = i <= 48 ? i / 2 : 24 - (i - 48) * 1.2;
      const state = play(back, 0, {}, i % every === 0);
      if (state.drill) drills.push(state.drill);
    }
    assert.deepEqual(drills, ["back", "strike"]);
  }
});
