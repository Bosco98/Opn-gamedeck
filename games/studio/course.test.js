import test from "node:test";
import assert from "node:assert/strict";
import { Scene, PerspectiveCamera } from "three";
import { course } from "./course.js";

function run(game, drive = () => {}, players = 1, seconds = 125) {
  const inputs = Array.from({ length: players }, () => ({
    a: true,
    x: 0,
    y: 0,
    press: {},
  }));
  let result, hud;
  const camera = new PerspectiveCamera();
  const step = course({
    game,
    inputs,
    scene: new Scene(),
    camera,
    players,
    hud(...parts) {
      hud = parts;
    },
    fx() {},
    end(...parts) {
      result = parts;
    },
  });
  for (let i = 0; i < 60 * seconds && !result; i++) {
    inputs.forEach((p, j) => {
      p.press = {};
      drive(p, i, j);
    });
    step(1 / 60);
    if (players === 2) step.view(1);
  }
  assert.ok(camera.position.toArray().every(Number.isFinite));
  return { result, hud };
}
const tricks = (p, i) => {
  if (i % 85 === 0) p.press = { b: true, x: true };
};
test("Copper Rush rewards finished rotations", () => {
  assert.equal(run("timber").result[0], "Rival wins");
  assert.equal(run("timber", tricks).result[0], "Victory");
});
test("Rocket Orchard rewards releasing drift in the bends", () => {
  assert.equal(run("rally").result[0], "Rival wins");
  const drift = (p, i) => {
    p.b = i % 110 < 60;
    p.x = Math.sin(i * 0.078) * 0.45;
    if (i % 85 === 0) p.press.x = true;
  };
  assert.equal(run("rally", drift).result[0], "Victory");
});
test("Cloud Passage has a reachable time target, and both seats earn time", () => {
  assert.equal(run("pass").result[0], "Time up");
  assert.equal(run("pass", (p) => (p.xBtn = true)).result[0], "Clear sky");
  const { hud } = run("pass", () => {}, 2, 5);
  assert.match(hud[1], /Team/);
  assert.ok(parseInt(hud[1].split(" ")[1]) > 43);
});
test("Sunset Lines resolves an airborne finish and banks completed tricks", () => {
  assert.equal(run("terrace").result[0], "Session over");
  assert.equal(run("terrace", tricks).result[0], "Goal reached");
});
