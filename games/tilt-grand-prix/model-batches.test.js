import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelBatches } from "./model-batches.js";

test("Sculta lamp rings retain all four mounting positions after batching", async () => {
  const bytes = await readFile(new URL("./alta.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "");
  const led = new Map(modelBatches(scene)).get("led").getAttribute("position");
  for (const x of [-0.798, -0.505, 0.505, 0.798]) {
    let count = 0;
    for (let i = 0; i < led.count; i++) {
      if (led.getZ(i) > 2.29 && Math.abs(led.getX(i) - x) < 0.12) count++;
    }
    assert.ok(count > 50, "Missing lamp at " + x);
  }
});
