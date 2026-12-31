import test from "node:test";
import assert from "node:assert/strict";
import { football, line, touch } from "./football.js";
function setup(players = 1) {
  const inputs = [0, 1].map(() => ({ x: 0, y: 0, press: {} }));
  const results = [];
  const s = football({
    players,
    inputs,
    roster: Array.from({ length: 6 }, () => ({})),
    fx() {},
    end(...args) {
      results.push(args);
    },
  });
  function tick(frames = 1) {
    for (let i = 0; i < frames; i++) {
      s.tick(0.05);
      for (const p of inputs) p.press = {};
    }
  }
  return { s, tick, p: inputs[0], other: inputs[1], results };
}

test("Golden Goal: aimed pass transfers control and the other player can switch", () => {
  const { s, p, other, tick } = setup(2);
  const start = s.control[1];
  p.y = -1;
  p.press.b = true;
  other.press.b = true;
  tick();
  assert.equal(s.flight.kind, "pass");
  assert.equal(s.control[0].profile.name, "INES");
  assert.notEqual(s.control[1], start);
  p.y = 0;
  tick(10);
  assert.equal(s.owner, s.control[0]);
  assert.equal(s.flight, null);
});

test("Golden Goal: a step over opens a shooting lane, goal resets for opponents", () => {
  const { s, p, tick } = setup();
  p.x = 1;
  p.xBtn = true;
  tick(8);
  p.press.y = true;
  tick(3);
  p.press.a = p.a = true;
  tick(11);
  p.a = false;
  tick();
  assert.equal(s.flight.kind, "shot");
  tick(11);
  assert.deepEqual(s.score, [1, 0]);
  assert.equal(s.flight.kind, "net");
  tick(25);
  assert.equal(s.owner.team, 1);
  assert.equal(s.flight, null);
});

test("Golden Goal: pause cancels a charged strike", () => {
  const { s, p, tick } = setup();
  p.press.a = p.a = true;
  tick(5);
  assert.ok(s.hold > 0);
  s.cancelGather();
  p.a = false;
  tick();
  assert.equal(s.flight, null);
  assert.equal(s.hold, 0);
});

test("Golden Goal: side boards and high shots rebound, ball inside the posts scores", () => {
  const { s, tick } = setup(2);
  s.flight = { kind: "shot", age: 0, bend: 0 };
  Object.assign(s.ball, { x: 1, z: touch - 0.01, vz: 12, y: 2.5 });
  tick();
  assert.ok(s.ball.vz < 0);
  Object.assign(s.ball, { x: line - 0.01, z: 0, vx: 10, vz: 0, y: 2.6 });
  tick();
  assert.ok(s.ball.vx < 0);
  assert.deepEqual(s.score, [0, 0]);
  Object.assign(s.ball, { x: line - 0.01, z: 0, vx: 10, y: 0.6 });
  tick();
  assert.deepEqual(s.score, [1, 0]);
});

test("Golden Goal: the first goal in extra time ends a tied match once", () => {
  const { s, tick, results } = setup();
  s.clock = 0.01;
  tick();
  assert.ok(s.overtime);
  s.flight = { kind: "shot", age: 0, bend: 0 };
  Object.assign(s.ball, { x: -line + 0.01, vx: -10 });
  tick(42);
  assert.equal(results.length, 1);
  assert.equal(results[0][0], "Tide win");
});

test("Golden Goal: time limit and score limit both end matches", () => {
  const { s, tick, results } = setup(2);
  s.score[0] = 2;
  s.clock = 0.01;
  tick();
  assert.equal(results[0][0], "Sol win");
  const match = setup();
  match.tick(2400);
  assert.equal(match.s.score[1], 3);
  assert.equal(match.results.length, 1);
});

for (const front of [true, false]) {
  test(
    "Golden Goal: " +
      (front
        ? "a timed toe poke leaves a loose ball"
        : "the carrier shields a tackle from behind"),
    () => {
      const { s, tick, other } = setup(2);
      tick(22);
      const start = s.owner,
        q = s.control[1];
      q.x = start.x + (front ? 1.38 : -1.38);
      q.z = start.z;
      other.press.a = true;
      tick();
      assert.equal(s.owner, start);
      assert.equal(s.flight, null);
      tick(2);
      assert.equal(s.flight?.kind, front ? "loose" : undefined);
      tick(2);
      assert.equal(s.owner, start);
      assert.equal(s.flight?.kind, front ? "loose" : undefined);
    },
  );
}
test("Golden Goal: a hard shot rebounds off a defender", () => {
  const { s, tick } = setup(2);
  s.flight = { kind: "shot", age: 0.1, bend: 0 };
  Object.assign(s.ball, { x: 2.22, y: 0.4, z: 0, vx: 15, vy: 0, vz: 0 });
  tick();
  assert.equal(s.flight?.kind, "loose");
  assert.ok(s.ball.vx < 0);
});
test("a sideways tackle steers the loose ball in either direction", () => {
  for (const dir of [-1, 1]) {
    const { s, tick, other } = setup(2);
    tick(22);
    const q = s.control[1];
    q.x = s.owner.x + 1.38;
    q.z = s.owner.z;
    other.y = dir;
    other.press.a = true;
    tick();
    other.y = -dir;
    tick(2);
    assert.equal(s.flight?.kind, "loose");
    assert.ok(s.ball.vz * dir > 2);
  }
});
test("a reversal rolls the ball around the carrier", () => {
  const { s, p, tick } = setup(2);
  tick(6);
  p.x = -1;
  let lateral = 0;
  for (let i = 0; i < 9; i++) {
    tick();
    lateral = Math.max(lateral, Math.abs(s.ball.z - s.owner.z));
  }
  assert.ok(lateral > 0.25);
  assert.ok(s.ball.x < s.owner.x);
});

test("winger stays clear of the stationary carrier on a central kickoff", () => {
  const { s, tick } = setup(2);
  const { x, z } = s.owner;
  tick(24);
  assert.equal(s.owner.x, x);
  assert.equal(s.owner.z, z);
  assert.ok(Math.abs(s.roster[1].z) > 2);
});

test("the supporting player tackles on the free side while the human marks", () => {
  const { s, tick } = setup(2);
  const [marker, helper, cover] = s.roster.slice(3);
  Object.assign(marker, { x: 0.32, z: 0.81 });
  Object.assign(helper, { x: 1, z: -1.4 });
  tick(22);
  assert.ok(helper.challenge);
  assert.ok(helper.z < s.owner.z && marker.z > s.owner.z);
  assert.ok(cover.x > 8);
  assert.equal(marker.challenge, null);
  tick(2);
  assert.equal(s.flight?.kind, "loose");
  assert.equal(s.owner.team, 0);
  tick(5);
  assert.equal(s.owner.team, 1);
});

test("solo teammate pursues the loose ball without a manual tackle", () => {
  const { s, p } = setup();
  let poke = false,
    recovered = false,
    cut = false;
  for (let i = 0; i < 60 * 12; i++) {
    const player = s.control[0];
    p.x = s.owner.team ? s.owner.x - player.x : 1;
    p.y = s.owner.team ? s.owner.z - player.z : 0;
    s.tick(1 / 60);
    if (s.owner.team && s.owner.cut) cut = true;
    if (
      s.owner.team &&
      s.flight?.kind === "loose" &&
      s.roster.slice(0, 3).some((q) => q !== player && q.challenge?.hit)
    )
      poke = true;
    if (poke && !s.flight && !s.owner.team) {
      recovered = true;
      break;
    }
  }
  assert.ok(cut);
  assert.ok(poke);
  assert.ok(recovered);
});

for (const [hz, players, starters] of [
  [15, 2, [0, 4]],
  [15, 1, [1, 5]],
  [30, 1, [1, 5]],
  [90, 1, [1, 5]],
]) {
  test(`Golden Goal: repeated tackles near boards resolve at ${hz} Hz with starters ${starters}`, () => {
    const roster = Array.from({ length: 6 }, (_, identity) => ({ identity }));
    for (const [team, id] of starters.entries()) {
      const i = team * 3;
      [roster[i], roster[id]] = [roster[id], roster[i]];
    }
    const inputs = [0, 1].map(() => ({ x: 0, y: 0, press: {} }));
    let ends = 0;
    const s = football({
      players,
      roster,
      inputs,
      fx() {},
      end() {
        ends++;
      },
    });
    // Solo leaves the controller idle. The local duel reproduces the
    // sideline loop by chasing every loose ball and shooting in range.
    for (let frame = 0; frame < hz * 180 && !s.done; frame++) {
      if (players === 2)
        for (const [team, p] of inputs.entries()) {
          const a = s.control[team],
            dir = team ? -1 : 1;
          p.press = {};
          if (a === s.owner && !s.flight) {
            p.x = dir;
            p.y = 0;
            p.a = s.hold < 0.55;
            if (a.x * dir > 3.1 && !s.hold) p.press.a = true;
          } else {
            const dx = s.ball.x - a.x,
              dz = s.ball.z - a.z,
              d = Math.max(1, Math.hypot(dx, dz));
            p.x = dx / d;
            p.y = dz / d;
            p.a = false;
            if (!s.flight && d < 1.4 && !a.cool) p.press.a = true;
          }
        }
      s.tick(1 / hz);
    }
    assert.equal(ends, 1);
    assert.notEqual(s.score[0], s.score[1]);
  });
}
test("a close manual tackle contacts the exposed ball before a full lunge would land", () => {
  const { s, tick, other } = setup(2);
  tick(22);
  const q = s.control[1];
  q.x = s.owner.x + 1.38;
  q.z = s.owner.z;
  other.press.a = true;
  tick();
  assert.equal(s.flight, null);
  tick();
  assert.equal(s.flight?.kind, "loose");
  assert.ok(q.challenge.hit);
});

for (const side of [1, -1]) {
  test(`quick repeat loses its burst even with exit direction ${side}`, () => {
    const { s, p, tick } = setup(2);
    const carrier = s.owner;
    // Isolate the dribble from defensive challenges during recovery.
    for (const defender of s.roster.slice(3)) defender.stun = 15;
    p.y = 1;
    p.press.y = true;
    tick();
    assert.equal(carrier.rushedCut, false);
    assert.equal(carrier.cutDuration, 0.25);
    p.y = 0;
    tick(31);
    assert.equal(s.owner, carrier);
    assert.equal(carrier.cool, 0);
    p.y = side;
    p.press.y = true;
    tick();
    assert.equal(carrier.rushedCut, true);
    assert.ok(carrier.cutDuration < 0.25);
    assert.equal(carrier.side, side);
  });
}

test("spacing out step-overs restores the full burst after a predictable sequence", () => {
  const { s, p, tick } = setup(2);
  const carrier = s.owner;
  for (const defender of s.roster.slice(3)) defender.stun = 25;
  for (const [side, delay, rushed] of [
    [1, 0, false],
    [-1, 65, false],
    [1, 65, true],
    [1, 245, false],
  ]) {
    p.y = 0;
    tick(delay);
    p.y = side;
    p.press.y = true;
    tick();
    assert.equal(s.owner, carrier);
    assert.ok(carrier.cut > 0);
    assert.equal(carrier.rushedCut, rushed);
  }
});
