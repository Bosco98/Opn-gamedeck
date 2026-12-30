import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { forms, hinge } from "./anatomy.js";
import { movement } from "./motion.js";
import { player } from "./combat.js";

test("both knee hinges keep their bend direction through a full sweep", () => {
  for (const form of forms)
    for (const side of [-1, 1]) {
      const hip = new Vector3(0, form.waist, 0);
      let prior;
      for (let deg = -125; deg <= 48; deg++) {
        const a = (deg * Math.PI) / 180;
        const target = hip.clone().add(new Vector3(Math.cos(a), Math.sin(a), side * 0.1));
        const knee = hinge(hip, target, side, true, form);
        const normal = new Vector3(-Math.sin(a), Math.cos(a), 0);
        assert.ok(knee.clone().sub(hip).dot(normal) > 0);
        assert.ok(Math.abs(knee.distanceTo(hip) - form.thigh) < 1e-6);
        assert.ok(Math.abs(knee.distanceTo(target) - form.shin) < 1e-6);
        if (prior) assert.ok(prior.distanceTo(knee) < 0.023);
        prior = knee;
      }
    }
});

test("crowded targets cannot fold elbows or knees through the body", () => {
  for (const form of forms)
    for (const leg of [true, false]) {
      const root = new Vector3(0, 1, 0);
      const tip = new Vector3(0.01, 0.97, 0.01);
      const mid = hinge(root, tip, 1, leg, form);
      const angle = (root.clone().sub(mid).angleTo(tip.clone().sub(mid)) * 180) / Math.PI;
      assert.ok(angle >= (leg ? 49 : 42) - 0.001);
    }
});

test("a forward shuffle releases the trailing shoe before it stretches the hip", () => {
  for (const [id, form] of forms.entries()) {
    const f = player(id),
      move = movement(form.stance);
    move(f, 1 / 120);
    for (let i = 0; i < 100; i++) {
      f.x += (f.face * 4.5) / 120;
      const { feet } = move(f, 1 / 120);
      assert.ok(feet[1].x > -0.77);
      assert.ok(feet[0].x > feet[1].x);
    }
  }
});
