import test from "node:test";
import assert from "node:assert/strict";
import { match, trajectory, peak, hoop, distance } from "./street.js";
function seed() {
  let v = 777;
  return () => (v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function create(players = 2, tipOff = false) {
  const inputs = [0, 1].map(() => ({ x: 0, y: 0, press: {} }));
  const s = match({
    players,
    tipOff,
    inputs,
    roster: Array.from({ length: 6 }, () => ({})),
    fx() {},
    end() {},
    random: seed(),
  });
  const run = (n) => {
    for (let i = 0; i < n; i++) {
      s.tick(1 / 60);
      for (const p of inputs) p.press = {};
    }
  };
  return { s, inputs, run };
}
test("distance, running and defense each lower the value of a timed shot", () => {
  function makes(d, pressure = 0, motion = 0, hold = peak) {
    const random = seed(),
      p = { x: 9.6 - d, z: 0, team: 0, slot: 0 };
    let count = 0;
    for (let i = 0; i < 1000; i++) {
      const aim = trajectory({ p, pressure, motion, hold, random });
      if (distance(aim, hoop(0)) <= 0.19) count++;
    }
    return count;
  }
  assert.ok(makes(5) > 800 && makes(5) < 960);
  assert.ok(makes(5, 1) < 450);
  assert.ok(makes(5, 0, 1) < makes(5));
  assert.ok(makes(12) < 160);
  assert.equal(makes(5, 0, 0, 0.18), 0);
  assert.equal(makes(5, 0, 0, 0.98), 0);
});
test("short shots miss physically and create a live rebound", () => {
  const { s, run, inputs } = create();
  inputs[0].press.a = inputs[0].a = true;
  run(8);
  inputs[0].a = false;
  run(1);
  assert.ok(s.flight.target.x < 9);
  for (let i = 0; i < 120 && s.flight?.kind === "shot"; i++) run(1);
  assert.equal(s.flight.kind, "loose");
  assert.deepEqual(s.score, [0, 0]);
  run(43);
  assert.equal(s.flight, null);
});
test("moving the release into the window scores an open jumper only after rim crossing", () => {
  const { s, run, inputs } = create();
  s.owner.x = 5;
  inputs[0].press.a = inputs[0].a = true;
  run(35);
  inputs[0].a = false;
  run(1);
  assert.equal(s.flight.kind, "shot");
  assert.equal(s.score[0], 0);
  run(45);
  assert.equal(s.score[0], 2);
  run(36);
  assert.equal(s.owner.team, 1);
});
test("a front defender jumping during the gather blocks an otherwise timed shot", () => {
  const { s, run, inputs } = create();
  s.owner.x = 5;
  s.control[1].x = 6;
  inputs[0].press.a = inputs[0].a = true;
  run(24);
  inputs[1].press.y = true;
  run(11);
  inputs[0].a = false;
  run(1);
  assert.equal(s.message, "BLOCK");
  assert.equal(s.flight.kind, "loose");
});
test("directional pass changes controlled player without refreshing clock", () => {
  const { s, run, inputs } = create();
  inputs[0].y = -1;
  inputs[0].press.b = true;
  run(30);
  assert.equal(s.owner.slot, 1);
  assert.equal(s.control[0], s.owner);
  assert.ok(s.clock < 15.6);
});
test("solo AI can finish a full game", () => {
  const { s, run } = create(1);
  run(60 * 500);
  assert.ok(s.finished);
  assert.ok(s.score[1] >= 11);
});
test("a rebound remains live on the ground until a player reaches it", () => {
  const { s, run } = create();
  s.flight = {
    kind: "loose",
    start: { x: 10, y: 3, z: 5 },
    target: { x: 10, y: 0.27, z: 5 },
    t: 0,
    duration: 0.2,
    lift: 0.1,
  };
  run(18);
  assert.equal(s.flight.kind, "loose");
  assert.equal(s.flight.t, 1);
  run(160);
  assert.equal(s.flight, null);
});
test("pause cancels a shot and a held button cannot shoot again on a catch", () => {
  const { s, inputs, run } = create();
  inputs[0].press.a = inputs[0].a = true;
  run(22);
  s.cancelGather();
  run(30);
  inputs[0].a = false;
  run(1);
  assert.equal(s.flight, null);
  assert.equal(s.hold, 0);
});
test("sprint in the lane gathers toward the basket and finishes above the rim", () => {
  const { s, inputs, run } = create();
  s.owner.x = 7.55;
  inputs[0].xBtn = inputs[0].press.a = inputs[0].a = true;
  run(35);
  assert.ok(s.owner.x > 8.65);
  inputs[0].a = false;
  run(15);
  assert.equal(s.message, "SLAM +2");
});
test("each Y move commits to distinct footwork and has a recovery period", () => {
  for (const [move, x, y] of [
    ["spin", 0, 0],
    ["cross", 0, 1],
    ["cross", 0, -1],
    ["behind", -1, 0],
    ["tunnel", 1, 0],
  ]) {
    const { s, inputs, run } = create();
    const p = s.owner;
    Object.assign(inputs[0], { x, y, press: { y: true } });
    run(1);
    assert.equal(p.move, move);
    assert.ok(p.spin > 0.33 && p.spin < 0.36);
    inputs[0].x = inputs[0].y = 0;
    run(21);
    assert.equal(p.spin, 0);
    if (move === "cross") assert.ok(p.z * y > 1);
    if (move === "behind") assert.ok(p.x < -4);
    if (move === "spin") assert.ok(p.x > -1.5 && p.x < -0.6);
    if (move === "tunnel") assert.ok(p.x > -0.6);
    inputs[0].press.y = true;
    run(1);
    assert.equal(p.spin, 0);
  }
});
test("a planted defender seals a tunnel, while a mistimed swipe opens it", () => {
  for (const lunging of [false, true]) {
    const { s, inputs, run } = create();
    run(30);
    const defender = s.control[1];
    defender.x = s.owner.x + 1;
    inputs[1].press.a = lunging;
    inputs[0].x = 1;
    inputs[0].press.y = true;
    run(1);
    if (lunging) {
      run(20);
      assert.equal(s.owner.team, 0);
      assert.ok(s.owner.x > defender.x);
    } else {
      assert.equal(s.message, "CUT OFF");
      inputs[1].press.a = true;
      run(1);
      assert.notEqual(s.owner, defender);
      assert.ok(defender.reach > 0);
    }
  }
});
test("a reach at the old position misses a moving crossover", () => {
  const { s, inputs, run } = create();
  run(30);
  inputs[0].y = 1;
  inputs[0].press.y = true;
  run(13);
  const q = s.control[1];
  q.x = s.owner.x;
  q.z = s.owner.z + 1;
  inputs[1].press.a = true;
  run(18);
  assert.equal(s.owner.team, 0);
  assert.equal(s.flight, null);
});
test("anticipating the exit pokes the ball free before a recovery", () => {
  const { s, inputs, run } = create();
  run(30);
  inputs[0].y = 1;
  inputs[0].press.y = true;
  run(13);
  assert.ok(s.owner.spin > 0);
  const q = s.control[1];
  q.x = s.owner.x + 1.45;
  q.z = s.owner.z + 1;
  inputs[1].press.a = true;
  run(1);
  assert.notEqual(s.owner, q);
  run(7);
  assert.equal(s.flight.kind, "loose");
  assert.equal(s.owner.team, 0);
  run(12);
  assert.equal(s.owner, q);
  assert.ok(s.clock > 15.9);
});
test("close finishes without sprint gather for a layup", () => {
  const { s, inputs, run } = create();
  s.owner.x = 7.15;
  inputs[0].press.a = inputs[0].a = true;
  run(35);
  assert.equal(s.owner.layup, true);
  assert.equal(s.owner.dunk, false);
  assert.ok(s.owner.x > 8);
  inputs[0].a = false;
  run(22);
  assert.equal(s.message, "LAYUP +2");
});
test("lineups have unique signatures and the power finisher takes off farther out", () => {
  for (const i of [0, 2]) {
    const { s, inputs, run } = create();
    assert.equal(new Set(s.roster.map((p) => p.profile.signature)).size, 6);
    s.owner = s.control[0] = s.roster[i];
    s.owner.x = 7;
    s.owner.z = 0;
    inputs[0].press.a = inputs[0].a = inputs[0].xBtn = true;
    run(1);
    assert.equal(s.owner.dunk, i === 2);
  }
});
test("starter selection moves abilities and shooting windows with the player", () => {
  const { s, run } = create();
  s.roster[0].identity = 1;
  s.roster[1].identity = 0;
  s.clock = 0;
  run(1);
  assert.equal(s.roster[0].profile.name, "LUX");
  assert.equal(s.roster[1].profile.name, "JET");
  const aim = (slot) =>
    trajectory({
      p: { x: 3, z: 0, team: 0, slot, profile: s.roster[0].profile },
      pressure: 0,
      motion: 0,
      hold: peak + 0.07,
      random: seed(),
    });
  assert.deepEqual(aim(0), aim(1));
});
test("a closing CPU defender bites on a timed fake and recovers", () => {
  const { s, run, inputs } = create(1);
  const q = s.control[1];
  q.x = s.owner.x + 2;
  q.vx = -3;
  inputs[0].y = 1;
  inputs[0].press.y = true;
  run(1);
  inputs[0].y = 0;
  run(12);
  assert.ok(q.bite > 0);
  assert.ok(q.z < -0.55);
  assert.ok(distance(s.owner, q) > 2);
  run(30);
  assert.equal(q.bite, 0);
  assert.ok(q.vz > 0);
});
test("a square defender with space or a human opponent never auto-bites", () => {
  for (const players of [1, 2]) {
    const { s, run, inputs } = create(players);
    const q = s.control[1];
    q.x = s.owner.x + (players === 1 ? 2 : 1.3);
    inputs[0].press.y = true;
    inputs[0].y = -1;
    run(1);
    assert.equal(q.bite, 0);
    if (players === 2) assert.equal(q.vz, 0);
  }
});
test("defenders leave a cushion on the perimeter and close on a gather", () => {
  const { s, run, inputs } = create(1);
  run(100);
  const q = s.control[1];
  assert.ok(distance(q, s.owner) > 1.6);
  inputs[0].press.a = inputs[0].a = true;
  run(18);
  assert.ok(distance(q, s.owner) < 1.4);
});
test("after a wing catch the passer cuts, then the other runner rotates in", () => {
  const { s, run, inputs } = create();
  const passer = s.owner;
  inputs[0].y = -1;
  inputs[0].press.b = true;
  run(26);
  assert.notEqual(s.owner, passer);
  assert.equal(s.cutter, passer);
  s.owner.x = 3;
  inputs[0].y = 0;
  run(45);
  assert.ok(passer.x > 0);
  assert.ok(Math.abs(passer.z) < 2);
  run(72);
  assert.notEqual(s.cutter, passer);
  assert.notEqual(s.cutter, s.owner);
});
test("good release feedback distinguishes range and pressure", () => {
  for (const [d, pressure, label] of [
    [5, 0, "OPEN 2PT"],
    [6.7, 0.8, "CONTESTED 3PT"],
    [9, 0.25, "GUARDED DEEP 3"],
  ]) {
    const aim = trajectory({
      p: { team: 0, x: 9.6 - d, z: 0 },
      hold: peak,
      motion: 0,
      pressure,
      random: seed(),
    });
    assert.equal(aim.label, "ON TIME · " + label);
  }
});

for (const t of [0, 1]) {
  test("tip-off rewards the closer jump from team " + t, () => {
    const { s, run, inputs } = create(2, true);
    run(30);
    inputs[1 - t].press.a = true;
    run(35);
    inputs[t].press.a = true;
    run(40);
    assert.equal(s.owner.team, t);
    assert.equal(s.flight, null);
    assert.equal(s.hold, 0);
    assert.equal(s.tip, null);
    assert.ok(s.clock > 15.8);
  });
}
test("tip-off leaves an outlet and an advanced runner on each team", () => {
  const { s } = create(2, true);
  for (const t of [0, 1]) {
    const wings = s.roster.filter((p) => p.team === t && p.slot !== 0);
    assert.ok(wings[0].x * wings[1].x < 0);
    assert.ok(wings[0].z * wings[1].z < 0);
  }
});

test("body contact alone and a reach through the ball handler do not steal", () => {
  for (const behind of [false, true]) {
    const { s, inputs, run } = create();
    run(30);
    const handler = s.owner,
      q = s.control[1];
    q.x = handler.x + (behind ? -0.83 : 0.83);
    q.z = handler.z;
    inputs[1].press.a = behind;
    run(14);
    assert.equal(s.flight, null);
    assert.equal(s.owner, handler);
  }
});
test("recovering your own loose dribble preserves the shot clock", () => {
  const { s, run } = create();
  run(30);
  const p = s.owner;
  s.clock = 5;
  s.flight = {
    kind: "loose",
    poke: true,
    start: { ...s.ball },
    target: { x: p.x, z: p.z, y: 0.21 },
    duration: 0.48,
    lift: 0.37,
    t: 0,
  };
  run(14);
  assert.equal(s.flight, null);
  assert.equal(s.owner, p);
  assert.ok(s.clock <= 5);
});
test("a directional swipe chooses the loose ball lane and chasing stays grounded", () => {
  for (const dir of [-1, 1]) {
    const { s, inputs, run } = create();
    run(30);
    const q = s.control[1];
    q.x = s.owner.x + 1.35;
    q.z = s.owner.z - 0.49;
    s.owner.beat = 0.12;
    inputs[1].y = dir;
    inputs[1].press.a = true;
    run(1);
    inputs[1].y = 0;
    run(7);
    assert.equal(s.flight?.kind, "loose");
    assert.ok((s.flight.target.z - s.flight.start.z) * dir > 0);
    inputs[0].press.a = true;
    run(1);
    assert.equal(s.owner.hop, 0);
  }
});

test("CPU closes after an idle possession and stays active after a new inbound", () => {
  const { s, run } = create(1);
  for (let n = 0; n < 2; n++) {
    const start = s.owner;
    run(100);
    assert.equal(s.owner, start);
    let sawPoke = false;
    for (let i = 0; i < 170; i++) {
      run(1);
      if (s.flight?.poke) {
        sawPoke = true;
        break;
      }
    }
    assert.ok(sawPoke);
    run(40);
    assert.equal(s.owner.team, 1);
    s.clock = 0;
    run(1);
    assert.equal(s.owner.team, 0);
  }
});
