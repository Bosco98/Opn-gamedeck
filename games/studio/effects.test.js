import test from "node:test";
import assert from "node:assert/strict";
import { Scene, PerspectiveCamera } from "three";
import { water } from "./water.js";
import { dust } from "./dust.js";
import { wear } from "./wear.js";
import { sunlight } from "./dusk.js";
import { roadMaterial } from "./materials.js";

function setup(game) {
  return {
    scene: new Scene(),
    game,
    cx: (s) => s * 0.13,
    cy: (s) => -0.12 * s,
    width: 5,
    finish: 100,
  };
}
function rider() {
  return {
    x: 0,
    s: 0,
    v: 24,
    h: 0,
    vy: 0,
    boost: 0,
    charge: 0,
    grind: 0,
    root: { rotation: { y: 0 } },
  };
}

for (const game of ["pass", "timber", "terrace", "rally"]) {
  test(game + " only creates wakes when the wheels touch the water", () => {
    const env = setup(game),
      w = water(env),
      p = rider();
    const { wakes } = env.scene.getObjectByName("Puddles").material.uniforms;
    assert.ok(w.wetAt(-1.35, 3));
    assert.equal(w.wetAt(5, 3), false);
    assert.equal(!!env.scene.getObjectByName("Harbor"), game === "terrace");
    w.update(0.05, [p]);
    p.s = 3;
    p.x = -1.35;
    p.h = 2;
    w.update(0.05, [p]);
    assert.ok(wakes.value.every((q) => q.w === 0));
    p.h = 0;
    p.s = 3.8;
    w.update(0.05, [p]);
    assert.ok(wakes.value.some((q) => q.w > 0));
    w.update(1, []);
    assert.ok(wakes.value.every((q) => q.w === 0));
  });
  test(game + " reuses texture maps and has a moving shadow camera", () => {
    const env = setup(game),
      camera = new PerspectiveCamera();
    const follow = sunlight(env.scene, game),
      light = env.scene.getObjectByName("key");
    follow(camera, 10, 5, -50);
    const direction = light.position.clone().sub(light.target.position);
    follow(camera, 15, 13, -87);
    assert.ok(
      direction.distanceTo(light.position.clone().sub(light.target.position)) <
        1e-6,
    );
    const a = roadMaterial(game, 0xffffff),
      b = roadMaterial(game, 0x272727);
    assert.equal(a.normalMap, b.normalMap);
    assert.equal(a.roughnessMap, b.roughnessMap);
    assert.ok(a.map.image.width >= 512);
  });
}
test("Shoe cuts leave scuffs while airborne players leave no marks", () => {
  const env = setup("nightshift"),
    marks = wear(env),
    geo = env.scene.children[0].geometry;
  const p = { x: 1, z: 2, vx: 4, vz: 0, body: { position: { y: 0 } } };
  const base = geo.instanceCount;
  marks(0.04, [p]);
  p.body.position.y = 1;
  p.vx = -4;
  marks(0.04, [p]);
  assert.equal(geo.instanceCount, base);
  p.body.position.y = 0;
  p.vx = 4;
  marks(0.04, [p]);
  assert.ok(geo.instanceCount > base);
});
test("Landing creates a short spray, without tracks across the jump", () => {
  const env = setup("timber"),
    plume = dust(env),
    marks = wear(env),
    p = rider();
  const [cloud, tread] = env.scene.children.map((o) => o.geometry),
    base = tread.instanceCount;
  function tick() {
    p.s += 0.7;
    plume(0.04, [p], () => true);
    marks(0.04, [p]);
  }
  p.h = 1;
  tick();
  tick();
  assert.equal(cloud.instanceCount, 0);
  assert.equal(tread.instanceCount, base);
  p.h = 0;
  tick();
  assert.ok(cloud.instanceCount >= 8);
  assert.equal(tread.instanceCount, base);
  for (let n = 0; n < 6000; n++) tick();
  assert.ok(tread.instanceCount > base);
  assert.ok(tread.instanceCount <= tread.attributes.startMark.count);
  assert.ok(cloud.instanceCount <= cloud.attributes.origin.count);
  plume(1, [], () => false);
  assert.equal(cloud.instanceCount, 0);
});
