const clamp = (x) => Math.max(-4.7, Math.min(4.7, x));
export function player(id) {
  return {
    x: id ? 1.49 : -1.49,
    face: id ? -1 : 1,
    y: 0,
    vy: 0,
    vx: 0,
    walk: 0,
    guard: false,
    hp: 100,
    heat: 0,
    stun: 0,
    attack: null,
    combo: 0,
    chain: 0,
    lastMove: "",
    counter: 0,
    dodge: 0,
    cool: 0,
    intent: "",
    buffer: 0,
    score: 0,
    blocked: 0,
    parry: 0,
    guardAge: 0,
  };
}

export function bot() {
  let thought = 0,
    move = {};
  return (f, rival, dt) => {
    thought -= dt;
    if (thought <= 0) {
      thought = 0.16 + Math.random() * 0.14;
      const dist = Math.abs(f.x - rival.x);
      const roll = Math.random();
      move = {};
      if (dist > 2.12) move.move = f.face;
      else if (rival.attack && roll < (rival.attack.kick ? 0.68 : 0.37)) move.x = true;
      else if (roll < 0.14) move.move = -f.face;
      else if (roll < 0.31) move.x = true;
      else if (roll > 0.41) move[f.heat === 100 ? "y" : dist > 1.7 || roll > 0.82 ? "b" : "a"] = true;
    }
    return move;
  };
}

export function press(f, key) {
  if (["a", "b", "y"].includes(key)) {
    f.intent = key;
    f.buffer = 0.24;
  }
}

// Follow-ups depend on landed moves. Recovery and guard windows remain
// open to the opponent. Holding punch keeps the original three-hit route.
const moves = {
  //                 start, duration, damage, reach, side, kick, forward speed
  jab: [0.09, 0.294, 6, 1.81, -1, false, 2],
  cross: [0.09, 0.294, 6, 1.81, 1, false, 2],
  high: [0.18, 0.49, 11, 2, 1, true, 2.9],
  body: [0.125, 0.36, 7, 1.93, -1, true, 2.8],
  uppercut: [0.145, 0.5, 14, 1.75, 1, false, 4.3],
  sweep: [0.17, 0.53, 10, 2.09, 1, true, 2.6],
  hook: [0.105, 0.38, 12, 2.02, 1, false, 7.2],
  heat: [0.23, 0.64, 22, 2.26, 1, true, 6],
};

function selectMove(f, key) {
  if (key === "y") return "heat";
  if (key === "a" && f.counter) return "hook";
  if (f.combo === 1 && f.lastMove === "jab") return key === "b" ? "body" : "cross";
  if (f.combo === 2 && f.lastMove === "body" && key === "a") return "uppercut";
  if (f.combo === 2 && f.lastMove === "cross" && key === "b") return "sweep";
  if (f.combo === 2 || key === "b") return "high";
  return "jab";
}

function windup(f, key) {
  const kind = selectMove(f, key);
  const special = kind === "heat";
  if (special && f.heat < 100) return;
  if (special) f.heat = 0;
  if (f.combo >= 3 || !["jab", "cross", "body"].includes(f.lastMove)) {
    f.combo = f.chain = 0;
    f.lastMove = "";
  }
  const [start, duration, damage, range, side, kick, speed] = moves[kind];
  f.attack = { kind, time: 0, start, duration, side, special, kick, damage, range };
  f.vx = f.face * speed;
  f.intent = "";
  f.buffer = 0;
  f.counter = 0;
  f.parry = 0;
}

function advance(f, rival, keys, dt) {
  for (const key of ["stun", "dodge", "cool", "chain", "buffer", "blocked", "parry", "counter"])
    f[key] = Math.max(0, f[key] - dt);
  if (!f.chain) {
    f.combo = 0;
    f.lastMove = "";
  }
  f.vy -= 17 * dt;
  f.y = Math.max(0, f.y + f.vy * dt);
  if (!f.y) f.vy = 0;
  if (!keys.x) f.guardAge = 0;
  f.guard = false;
  f.walk = 0;
  f.x = clamp(f.x + f.vx * dt);
  f.vx *= Math.exp(-9 * dt);
  if (f.stun) return;
  if (f.attack) {
    f.attack.time += dt;
    // A fresh tap after contact can link a little earlier than a held input.
    const link =
      f.attack.clean && f.buffer && !keys.x && ["jab", "cross", "body"].includes(f.attack.kind);
    if (f.attack.time >= f.attack.duration - (link ? 0.055 : 0)) f.attack = null;
    else return;
  }
  if (f.dodge) return;
  f.face = rival.x > f.x ? 1 : -1;
  if (keys.down && !f.cool && !f.y) {
    f.dodge = 0.32;
    f.cool = 0.85;
    f.vx = -f.face * 10;
    return;
  }
  f.guard = !!keys.x && !f.y;
  if (f.guard) {
    f.guardAge += dt;
    return;
  }
  if (keys.up && !f.y) f.vy = 6.1;
  const intent = f.buffer
    ? f.intent
    : keys.y && f.heat === 100
      ? "y"
      : keys.b
        ? "b"
        : keys.a
          ? "a"
          : null;
  // Holding an attack while closing a large gap runs into range before repeating.
  const pursuing = keys.move === f.face && Math.abs(f.x - rival.x) > 2.08;
  if (intent && (f.buffer || !pursuing)) windup(f, intent);
  if (!f.attack) {
    const dir = keys.move || 0;
    f.walk = Math.abs(dir);
    f.x = clamp(f.x + dir * dt * 4.5);
  }
}

function contact(f, rival) {
  const a = f.attack;
  if (!a || a.hit || a.time < a.start || a.time > a.start + 0.086 || rival.dodge) return;
  const dist = (rival.x - f.x) * f.face;
  if (a.kind === "sweep" && rival.y - f.y > 0.24) return false;
  return dist > 0 && dist < a.range && Math.abs(f.y - rival.y) < (a.special ? 1.3 : 0.85);
}

function hit(f, rival, attack, impact) {
  attack.hit = true;
  attack.contactGap = Math.abs(f.x - rival.x);
  const { special, kick, damage, kind } = attack;
  const blocked = rival.guard && !special;
  const parried = blocked && rival.guardAge < 0.112;
  const amount = blocked ? (kick && !parried ? 2 : 0) : damage;
  rival.hp = Math.max(0, rival.hp - amount);
  f.score += amount * 10;
  if (!blocked) {
    attack.clean = true;
    f.lastMove = kind;
    f.combo++;
    f.score += (f.combo - 1) * 35;
    f.chain = kind === "body" ? 0.61 : f.combo >= 3 || kick ? 0.45 : 0.57;
    f.heat = Math.min(100, f.heat + (special ? 0 : kick ? 24 : 18));
    rival.heat = Math.min(100, rival.heat + 10);
    rival.reaction = kind === "uppercut" || kind === "high" || special ? "launch" : kind;
    rival.counter = 0;
    rival.parry = 0;
    rival.attack = null;
    rival.stun = special
      ? 0.56
      : kind === "uppercut"
        ? 0.48
        : kind === "sweep"
          ? 0.46
          : kind === "body"
            ? 0.256
            : kind === "hook"
              ? 0.32
              : kick
                ? 0.35
                : 0.192;
    rival.combo = 0;
    if (rival.reaction === "launch") rival.vy = special ? 5 : kind === "uppercut" ? 4.65 : 3;
  } else {
    f.combo = f.chain = 0;
    f.lastMove = "";
    rival.blocked = 0.31;
    if (parried) {
      rival.parry = 0.59;
      rival.counter = 0.38;
      rival.heat = Math.min(100, rival.heat + 23);
      f.reaction = "parry";
      f.stun = 0.38;
      f.attack = null;
      f.vx = -f.face * 3.4;
    }
  }
  rival.vx =
    f.face *
    (parried
      ? 1.5
      : blocked
        ? 4
        : kind === "body"
          ? 2.15
          : kind === "sweep"
            ? 5
            : kind === "uppercut"
              ? 6
              : kind === "hook"
                ? 7
                : kick
                  ? 12
                  : 2.35);
  impact(rival, blocked, special, kick);
}

export function step(players, inputs, dt, impact) {
  const [a, b] = players;
  advance(a, b, inputs[0], dt);
  advance(b, a, inputs[1], dt);
  const gap = Math.abs(b.x - a.x);
  // Leave room for both lead knees when the fighters close in.
  const separation = 1.54;
  if (gap < separation && Math.abs(a.y - b.y) < 0.89) {
    const sign = b.x >= a.x ? 1 : -1;
    const limit = 4.7 - separation / 2;
    const middle = Math.min(limit, Math.max(-limit, (a.x + b.x) / 2));
    a.x = middle - (sign * separation) / 2;
    b.x = middle + (sign * separation) / 2;
  }
  // Trades land simultaneously even when the first hit cancels a windup.
  const strikeA = contact(a, b) && a.attack;
  const strikeB = contact(b, a) && b.attack;
  if (strikeA) hit(a, b, strikeA, impact);
  if (strikeB) hit(b, a, strikeB, impact);
}
