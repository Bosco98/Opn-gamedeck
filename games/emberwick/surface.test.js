import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { Run } from "./course.js";
import { addPools, disturb, updateSurface, drawDebris } from "./surface.js";

test("a wet landing and dry jump in co-op generate separate effects that expire", () => {
  const run = new Run();
  run.startRun([true, true]);
  const groups = run.stones.map(() => new Group());
  addPools(run.stones, groups);

  const colors = new Set();
  const ctx = {
    save() {},
    restore() {},
    fillRect() { colors.add(this.fillStyle); },
  };
  const [first, second] = run.players;
  const pool = groups[0].children[0];
  const uniforms = pool.material.uniforms;
  second.x = run.stones[0].x + pool.position.x;
  disturb(first, "jump");
  disturb(second, "land");
  updateSurface(run, 0, 0.016);
  drawDebris(ctx, Math.round, Math.round, 0.016);
  assert.equal(colors.size, 2);
  assert.equal(uniforms.rings.value.filter(r => r.z < 1).length, 1);
  assert.equal(uniforms.rings.value[0].x, second.x);
  assert.equal(uniforms.fire.value[1].x, second.x);

  for (let i = 0; i < 20; i++) {
    updateSurface(run, i * 0.1, 0.1);
    drawDebris(ctx, Math.round, Math.round, 0.1);
  }
  colors.clear();
  drawDebris(ctx, Math.round, Math.round, 0.1);
  assert.equal(colors.size, 0);
  assert.equal(uniforms.rings.value.filter(r => r.z < 1).length, 0);
});
