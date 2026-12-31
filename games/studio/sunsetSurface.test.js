import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { skater, cx, cy } from "./sunsetRide.js";
import { period, poolMask, waterAt, wheelSpray } from "./sunsetSurface.js";

test("The reflection map and wheel contacts share sparse puddles", () => {
  const { data, width, height } = poolMask().image;
  const coverage = data.filter((n) => n > 45).length / data.length;
  assert.ok(coverage > 0.05 && coverage < 0.16);
  for (let i = 0; i < data.length; i += 97) {
    const x = (((i % width) + 0.5) / width - 0.5) * 10.1;
    const s = ((Math.floor(i / width) + 0.5) / height) * period;
    assert.ok(Math.abs(data[i] - 255 * waterAt(x, s + period)) < 0.51);
  }
});

test("A puddle sprays once on entry, stops in air and splashes on landing", () => {
  const scene = new Scene(),
    hits = [],
    p = skater(0);
  const tick = wheelSpray(scene, cx, cy, true, (kind) => hits.push(kind));
  const geo = scene.children[0].geometry;
  p.s = 9;
  p.v = 25;
  tick([p], 1);
  tick([p], 2);
  assert.deepEqual(hits, ["splash"]);
  assert.equal(geo.attributes.life.getZ(0), 1);
  const before = geo.instanceCount;
  p.h = 1;
  tick([p], 3);
  assert.equal(geo.instanceCount, before);
  p.h = 0;
  tick([p], 4);
  assert.deepEqual(hits, ["splash", "splash"]);
  p.s = 20;
  p.slide = 1;
  const start = geo.instanceCount;
  tick([p], 5);
  assert.ok(geo.instanceCount > start);
  assert.equal(geo.attributes.life.getZ(start), 0);
  assert.equal(p.inWater, false);
});

test("Dry downhill slides emit dust only and reuse a fixed particle pool", () => {
  const scene = new Scene(),
    p = skater(0, "coast");
  const tick = wheelSpray(scene, cx, cy, false, () =>
    assert.fail("unexpected splash"),
  );
  p.s = 9;
  p.v = 24;
  p.slide = 1;
  for (let i = 0; i < 500; i++) tick([p], i / 60);
  const geo = scene.children[0].geometry;
  assert.equal(geo.instanceCount, geo.attributes.life.count);
  for (let i = 0; i < geo.instanceCount; i++)
    assert.equal(geo.attributes.life.getZ(i), 0);
});
