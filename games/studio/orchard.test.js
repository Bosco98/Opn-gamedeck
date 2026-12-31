import test from "node:test";
import assert from "node:assert/strict";
import { driveKart, position } from "./orchard.js";
function driver(s = 0) {
  return {
    s,
    x: 0,
    h: 0,
    v: 25,
    turn: 0,
    draft: 0,
    boost: 0,
    charge: 0,
    stun: 0,
    immunity: 0,
  };
}
const pad = { press: {} };
test("Drafting requires a moving kart in the same lane and fades outside the wake", () => {
  const p = driver(),
    q = driver(8);
  const run = () => driveKart(p, [p, q], pad, 0, false, 0.1, () => {});
  for (let i = 0; i < 6; i++) run();
  assert.equal(p.draft, 1);
  q.x = 3;
  run();
  assert.ok(p.draft > 0 && p.draft < 1);
  for (let i = 0; i < 10; i++) run();
  assert.equal(p.draft, 0);
  q.x = 0;
  q.finished = 1;
  run();
  assert.equal(p.draft, 0);
});
test("Pulse respects range, air, and the recovery window", () => {
  const p = driver(),
    q = driver(6),
    r = driver(19),
    t = driver(4);
  t.h = 2;
  const fire = () => {
    p.gadget = "Pulse";
    driveKart(
      p,
      [p, q, r, t],
      { press: { x: true } },
      0,
      false,
      0.01,
      () => {},
    );
  };
  fire();
  assert.ok(q.stun > 0);
  assert.equal(r.stun + t.stun, 0);
  assert.equal(p.gadget, "");
  q.stun = 0;
  fire();
  assert.equal(q.stun, 0);
});
test("A drift releases once and braking cancels it", () => {
  for (const brake of [false, true]) {
    const p = driver();
    let releases = 0;
    const tick = (b, stop) =>
      driveKart(p, [p], { b, press: {} }, 1, stop, 0.05, () => releases++);
    for (let i = 0; i < 20; i++) tick(true, false);
    tick(false, brake);
    tick(false, false);
    assert.equal(releases, brake ? 0 : 1);
    assert.equal(p.charge, 0);
  }
});
test("Finish order uses crossing time even when a later kart travels further", () => {
  const p = { s: 1584.1, finished: 40 },
    q = { s: 1584.4, finished: 40.01 },
    r = { s: 1583 };
  const a = [p, q, r];
  assert.deepEqual(
    a.map((d) => position(d, a)),
    [1, 2, 3],
  );
});

test("one item press uses one slot even when the frame has several physics steps", () => {
  const p = { ...driver(), gadget: "Shield", reserve: ["Vault", "Turbo"] };
  const press = { press: { x: true } };
  for (let i = 0; i < 5; i++)
    driveKart(p, [p], press, 0, false, 1 / 90, () => {}, i === 0);
  assert.ok(p.immunity > 4);
  assert.equal(p.gadget, "Vault");
  assert.deepEqual(p.reserve, ["Turbo"]);
  driveKart(p, [p], press, 0, false, 1 / 90, () => {});
  assert.ok(p.vy > 0);
  assert.equal(p.gadget, "Turbo");
});
test("all three tracks join continuously and driver choices remain unique", async () => {
  const { order, ribbon, grade } = await import("./festival.js");
  for (const circuit of [0, 1, 2])
    for (const fn of [ribbon, grade])
      for (const s of [0, 3, 421, 791])
        assert.ok(Math.abs(fn(circuit, s) - fn(circuit, s + 792)) < 1e-9);
  assert.equal(new Set(order({ driver: [4, 3] })).size, 8);
});
