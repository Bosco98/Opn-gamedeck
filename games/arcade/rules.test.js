import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { start, step, clamp, distance, pads, rank } from "./rules.js";
const titles = JSON.parse(readFileSync(new URL("./list.json", import.meta.url)));
const registry = JSON.parse(
  readFileSync(new URL("../../console/public/games.json", import.meta.url)),
).games;
const dt = 1 / 90;
function tick(g, k = {}, n = 1) {
  for (let i = 0; i < n; i++) step(g, [{ x: 0, z: 0, ...k }], dt);
}
function drive(g, p, i) {
  const obj = g.objects[p.next],
    d = obj?.s - p.s;
  const dest = obj?.kind === "beam" ? -obj.x : obj?.x || 0;
  return {
    x: clamp((dest - p.x - p.dx * 0.16) * 0.52, -1, 1),
    z: 0,
    a: g.id !== "jet" || p.energy > 20,
    b:
      g.id === "bike"
        ? p.y > 0 && p.air < 0.85
        : g.id === "jet"
          ? obj?.kind === "beam" && d < 12
          : g.id === "deck",
    tap:
      g.id === "wall"
        ? obj?.kind === "gap" && d < 8
        : g.id === "deck"
          ? i % 110 === 0 || i % 110 === 12
          : !!p.energy,
  };
}
for (const [id, title] of Object.entries(titles)) {
  test(title.name + " has its own game URL, controller and cover", () => {
    const item = registry.find((t) => t.id === id);
    assert.equal(item.title, title.name);
    assert.equal(item.url, "games/arcade/index.html?game=" + id);
    assert.equal(item.maxPlayers, 2);
    assert.equal(item.profile, "classic");
    assert.ok(existsSync(new URL("../../console/public/" + item.cover, import.meta.url)));
  });
  for (const count of [1, 2])
    test(title.name + " completes with " + count + " player(s)", () => {
      const g = start(id, count),
        p = g.riders[0];
      if (g.road) {
        for (let i = 0; i < 9000 && !g.winner; i++)
          step(
            g,
            g.riders.slice(0, count).map((r) => drive(g, r, i)),
            dt,
          );
        assert.ok(!p.failed);
        assert.ok(p.s >= g.len);
        if (id === "ski") assert.ok(p.score >= 15);
        if (id === "wall") assert.ok(p.score >= 6);
        if (id === "bike" || id === "deck") assert.ok(p.score >= 500);
        if (id === "gt") assert.ok(p.score >= 4);
        if (id === "kart") assert.ok(p.turbo || g.events.length > 4);
        if (id === "jet") assert.ok(g.events.length > 4);
      } else if (id === "ink") {
        for (let i = 0; i < 5500; i++)
          tick(g, { x: Math.cos(i / 100), z: Math.sin(i / 85), a: true, b: true });
        assert.ok(p.score > 0);
        assert.ok(g.riders.reduce((a, b) => a + b.score, 0) <= 187);
      } else if (id === "isle") {
        for (const j of [1, 2, 3, 4, 5, 6, 7, 8, 1, 0]) {
          const dest = pads[j];
          for (let i = 0; i < 360 && distance(p, dest) > 0.5; i++) {
            tick(g, { x: dest.x - p.x, z: dest.z - p.z, tap: !p.vy, b: true });
          }
          tick(g, {}, 180);
          assert.ok(distance(p, dest) < 2, "island " + j + " at " + p.x + "," + p.z);
        }
        assert.equal(p.score, 5);
      } else {
        for (let i = 0; i < 5000 && !g.winner; i++) {
          const q = g.riders[1],
            owns = g.ball.owner === 0;
          tick(
            g,
            owns ? { a: p.held < 0.54 } : { b: distance(p, q) < 1.85, x: q.x - p.x, z: q.z - p.z },
          );
        }
        assert.ok(p.score >= 5);
      }
      assert.ok(g.winner);
      const end = g.t;
      tick(g);
      assert.equal(g.t, end);
    });
}
test("finish order takes precedence over crossing distance", () => {
  const g = start("gt"),
    [p, q] = g.riders;
  p.s = 1780;
  p.done = 42;
  q.s = 1780.1;
  q.done = 43;
  assert.equal(rank(g, p), 1);
});
test("landing on broken stones costs three seconds", () => {
  const g = start("wall"),
    p = g.riders[0];
  p.next = 2;
  p.s = g.objects[2].s - 0.01;
  p.speed = 20;
  tick(g);
  assert.ok(p.stun > 0 && p.clock < 41);
});
test("shield prevents barrier slowdown", () => {
  for (const b of [false, true]) {
    const g = start("jet"),
      p = g.riders[0];
    p.next = 2;
    p.s = g.objects[2].s - 0.01;
    p.speed = 20;
    p.x = g.objects[2].x;
    tick(g, { b });
    assert.equal(p.stun === 0, b);
  }
});
for (const id of ["gt", "jet", "kart"])
  test(id + " rewards steering and using the course", () => {
    const passive = start(id),
      active = start(id);
    for (let i = 0; i < 5400; i++) {
      tick(passive, { a: true });
      tick(active, drive(active, active.riders[0], i));
    }
    assert.equal(active.winner, "Place 1 of 6");
    assert.ok(rank(passive, passive.riders[0]) > 1);
  });
