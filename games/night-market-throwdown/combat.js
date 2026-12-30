import { roster } from "./roster.js";
export const MAX_HP = 160;
const clamp = (x) => Math.max(-4.7, Math.min(4.7, x));
export function player(id, style = id) {
  return {
    style,
    skillTime: 0,
    reverse: 0,
    low: false,
    duck: 0,
    command: "",
    notice: "",
    noticeTime: 0,
    tapWindow: 0,
    tapDir: 0,
    moveHeld: 0,
    dashCool: 0,
    backdash: 0,
    pace: 0,
    brace: 0,
    reply: 0,
    stepDelay: 0,
    downHeld: false,
    launched: false,
    airHits: 0,
    knockdown: 0,
    rise: 0,
    jabPressure: 0,
    repeated: 0,
    hardLanding: false,
    held: { a: false, b: false, y: false },
    x: id ? 1.49 : -1.49,
    face: id ? -1 : 1,
    y: 0,
    vy: 0,
    vx: 0,
    walk: 0,
    guard: false,
    hp: MAX_HP,
    escape: false,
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
    released: 1,
    canParry: false,
  };
}

// The club opponent commits to a decision and leaves time to answer.
// It reads spacing and guard, never a pending attack or buffered input.
export function bot(level = 0, random = Math.random) {
  if (level === 2) return tournament();
  let wait = 0.45,
    move = {},
    string,
    last,
    attacks = 0,
    defend = false;
  return (f, rival, dt) => {
    if (f.stun || f.knockdown) {
      // After a combo, Street guards high on recovery. A sweep or a
      // delayed strike can beat that habit.
      if (level && rival.combo >= 2) defend = true;
      string = null;
      wait = level ? 0.12 : 0.24;
      return (move = {});
    }
    if (level && !f.attack && (f.counter || (f.brace && !f.low))) {
      if (!f.buffer) press(f, "a");
      wait = 0.48;
      return (move = {});
    }
    if (defend && !f.launched && Math.abs(f.x - rival.x) < 2.2) {
      defend = false;
      wait = 0.42;
      return (move = { x: true });
    }
    if (f.attack?.clean && f.attack !== last) {
      last = f.attack;
      if (f.attack.kind === "jab" && random() < (level ? 0.59 : 0.28)) string = f.attack;
    }
    if (string && string === f.attack && string.time > 0.17) {
      press(f, random() < 0.6 ? "a" : "b");
      string = null;
      wait = 0.63;
    }
    wait -= dt;
    if (wait > 0 || f.attack) return move;
    const gap = Math.abs(f.x - rival.x);
    move = {};
    wait = 0.22 + random() * 0.13;
    if (gap > 2.18) {
      move.move = f.face * (gap > 3 ? 0.82 : 0.47);
    } else if (rival.knockdown || attacks >= (level ? 3 : 2)) {
      attacks = 0;
      move.move = -0.48 * f.face;
      wait = 0.32;
    } else {
      const roll = random();
      if (roll < (level ? 0.27 : 0.18)) {
        move.x = true;
        move.down = random() < 0.2;
      } else if (roll < 0.36) {
        move.move = gap < 1.85 ? -0.4 * f.face : 0.44 * f.face;
      } else {
        attacks++;
        if (roll > 0.92 && !f.skillTime) press(f, "y");
        else if (level && rival.guard && !rival.low && roll > 0.68) press(f, "b", { down: true });
        else if (gap > 1.89 || roll > 0.7) press(f, "b");
        else press(f, "a");
        wait = (level ? 0.44 : 0.65) + random() * 0.23;
      }
    }
    return move;
  };
}
function tournament() {
  let lastJab,
    answered = false,
    thought = Math.random() * 0.16,
    move = {};
  return (f, rival, dt) => {
    if (
      f.stun &&
      f.heat >= 50 &&
      !f.launched &&
      !f.knockdown &&
      rival.combo >= 2 &&
      f.stun < 0.19 &&
      f.stun >= 0.19 - dt &&
      Math.random() < 0.68
    )
      press(f, "y", { x: true });
    // Decide on get-up before the next neutral decision. A fighter who
    // has eaten a jab string can duck the next opener and punish a miss.
    if (f.knockdown > 0.25) {
      if (!move.recover) {
        const roll = Math.random();
        move = {
          recover: true,
          move: roll < 0.35 ? -f.face : 0,
          x: roll < 0.9,
          down: rival.jabPressure > 0 && roll < (rival.repeated === 2 ? 0.89 : 0.56),
        };
        thought = 0.16;
      }
      return move;
    }
    if (f.knockdown) return move;
    if (
      f.low &&
      rival.attack?.kind === "jab" &&
      rival.attack.time > 0.18 &&
      !rival.attack.hit &&
      !f.buffer
    ) {
      press(f, rival.attack.art ? "b" : "a", rival.attack.art ? { move: -f.face } : {});
      move = {};
      thought = 0.21;
    }
    // Convert a clean jab with a body shot. Never queue it on a block.
    if (f.attack?.clean && f.attack.kind === "jab" && f.attack.time >= 0.14 && f.attack !== lastJab) {
      lastJab = f.attack;
      if (!f.buffer && !move.x && Math.random() < 0.72) {
        press(f, "b");
        thought = 0.16;
      }
    }
    // Respond once to contact instead of waiting for the next spacing decision.
    if (!f.counter && !f.reply) answered = false;
    if ((f.counter || f.reply) && !answered && !f.attack) {
      answered = true;
      if (Math.abs(f.x - rival.x) < 2.23 && Math.random() < 0.75) {
        move = {};
        press(f, "a");
      }
      thought = 0.14;
    }

    thought -= dt;
    if (thought <= 0) {
      thought = 0.16 + Math.random() * 0.14;
      const dist = Math.abs(f.x - rival.x);
      const roll = Math.random();
      move = {};
      const nearWall = f.x * f.face < -3.75;
      const preferred = roster[f.style].spacing;
      const useArt = [
        dist > 1.97 && dist < 2.6,
        dist < 1.88 && rival.guard,
        dist < 2.25 && !nearWall && !rival.guard,
        dist > 1.97 && dist < 2.47,
      ][f.style];
      if (rival.repeated === 2 && rival.style === 0 && rival.jabPressure && dist < 2.4 && roll < 0.63) {
        if (dist < 2.05) press(f, "b", { move: -f.face });
        else move.x = true;
      } else if (rival.knockdown > 0.16) {
        if (dist < 2.25) move.move = -f.face;
      } else if (f.attack?.clean && f.attack.kind === "uppercut" && roll < 0.65) press(f, "b");
      else if (
        useArt &&
        !f.stun &&
        !f.attack &&
        roll < (f.style === 2 ? 0.53 : f.style === 0 ? 0.18 : 0.3)
      )
        press(f, "a", { move: -f.face });
      else if (
        rival.attack &&
        !rival.attack.hit &&
        rival.attack.time >= (f.style === 2 ? 0.06 : 0.075) &&
        rival.attack.time < rival.attack.start &&
        dist < 2.65 &&
        roll < (f.style === 2 ? 0.85 : 0.74)
      ) {
        // Evade guard breaks and brace at the likely height of the strike.
        if (rival.attack.special || (rival.attack.skill && rival.style === 3)) {
          if (rival.attack.kind === "sweep") move.up = true;
          else move.down = true;
        } else {
          move.x = true;
          move.down = rival.attack.kind === "sweep" || (rival.attack.kind === "high" && roll < 0.3);
        }
      } else if (
        !rival.jabPressure &&
        !rival.guard &&
        !rival.attack &&
        !rival.stun &&
        !f.attack &&
        dist < 2.8 &&
        Math.random() < 0.48
      ) {
        // Probe just outside punching distance, then step in or give ground.
        thought = 0.12 + Math.random() * 0.12;
        if (dist > preferred + 0.09) move.move = f.face * 0.55;
        else if (!nearWall && dist < preferred && roll < 0.36) move.move = -f.face * 0.74;
        else move.x = true;
      } else if (dist > 2.12) {
        if (f.style === 0 && dist < 2.85 && !f.skillTime && roll < 0.32) press(f, "y");
        else if (rival.jabPressure && dist < 2.55 && roll < 0.5) move.b = true;
        else move.move = f.face;
      } else if (rival.jabPressure && roll < (rival.repeated === 2 ? 0.83 : 0.4)) {
        move.x = true;
        move.down = true;
      } else if (
        rival.attack?.kind === "jab" &&
        rival.attack.time > rival.attack.start + 0.09 &&
        !rival.attack.hit
      )
        press(f, "b", { move: -f.face });
      else if (rival.attack?.skill && rival.style === 3 && roll < 0.62) move.up = true;
      else if (rival.attack && f.style === 2 && !f.skillTime && roll < 0.72) press(f, "y");
      else if (!f.skillTime && f.style !== 2 && roll < 0.26) press(f, "y");
      else if (rival.low && roll < 0.6) press(f, "b", { move: -f.face });
      else if (rival.guard && !rival.low && roll < 0.58) press(f, "b", { down: true });
      else if (rival.low || (roll > 0.82 && dist < 1.85)) press(f, "a", { move: f.face });
      else if (rival.attack?.kind === "sweep" && roll < 0.69) {
        move.x = true;
        move.down = true;
      } else if (rival.attack && roll < (rival.attack.kick ? 0.68 : 0.37)) move.x = true;
      else if (roll < 0.14) move.move = -f.face;
      else if (roll < 0.31) move.x = true;
      else if (roll > 0.41) move[f.heat === 100 ? "y" : dist > 1.7 || roll > 0.82 ? "b" : "a"] = true;
    }
    return move;
  };
}

export function canEscape(f) {
  return (
    f.heat >= 50 &&
    f.hp > 0 &&
    !f.y &&
    !f.launched &&
    !f.knockdown &&
    !!(f.brace || (f.stun && f.reaction !== "parry"))
  );
}

export function press(f, key, keys = {}) {
  if (["a", "b", "y"].includes(key)) {
    if (key === "y" && keys.x) {
      if (canEscape(f)) f.escape = true;
      return;
    }
    if (key === "y" && f.skillTime && f.heat < 100) return;
    if (f.knockdown > 0.13 || f.stun > 0.23) return;
    // Store one extra deliberate tap through hit stop. Only a landed
    // strike can spend it. Blocking, missing and taking a hit clear it.
    if (f.human && f.buffer && key !== "y" && f.intent !== "y") {
      f.nextTap ??= key;
      return;
    }
    const direction = (keys.move || 0) * f.face;
    f.command =
      key === "a" && direction < -0.5
        ? "art"
        : key === "b" && direction > 0.5 && !keys.down
          ? "high"
          : key === "b" && keys.down
            ? "sweep"
            : key === "a" && direction > 0.5
              ? "uppercut"
              : key === "b" && direction < -0.5
                ? "body"
                : "";
    f.intent = key;
    // A hit confirm has a wider input window than a missed attack.
    f.buffer = f.human && f.attack ? 0.32 : f.attack?.hit ? 0.24 : 0.15;
  }
}

// Follow-ups depend on landed moves. Recovery and guard windows remain
// open to the opponent. Each strike needs a new press.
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

function announce(f, text, duration = 0.58) {
  f.notice = text;
  f.noticeTime = duration;
}
function selectMove(f, key) {
  if (key === "y") return "heat";
  if (key === "a" && f.counter) return "hook";
  if (
    f.buffer &&
    f.command &&
    !(f.human && f.combo && f.command === "uppercut" && ["jab", "cross"].includes(f.lastMove))
  )
    return f.command;
  if (f.lastMove === "body" && key === "b") return "sweep";
  if (f.lastMove === "body" && key === "a") return "uppercut";
  if (f.lastMove === "cross" && key === "a" && f.buffer) return roster[f.style].ender;
  if (f.combo === 1 && f.lastMove === "jab") return key === "b" ? "body" : "cross";

  if (f.combo === 2 && f.lastMove === "cross" && key === "b") return "sweep";
  if (key === "b") return "high";
  return "jab";
}

function windup(f, key, reversal = false) {
  const profile = roster[f.style];
  const skill = reversal || (key === "y" && f.heat < 100);
  if (skill && !reversal) {
    if (f.skillTime) {
      f.buffer = 0;
      return;
    }
    f.skillTime = 6;
    announce(f, profile.skill);
    if (f.style === 2) {
      f.reverse = 0.32;
      f.buffer = 0;
      f.intent = "";
      f.vx = 0;
      return;
    }
  }
  const follow = !skill && f.attack?.clean && f.attack.kind === "uppercut" && key !== "y" && f.buffer;
  const choice = skill ? profile.kind : follow ? (key === "a" ? "hook" : "high") : selectMove(f, key);
  const art = choice === "art" ? profile.art : null;
  const kind = art?.kind || choice;
  const special = kind === "heat";
  if (special) f.heat = 0;
  if (
    !follow &&
    ((f.combo >= 3 &&
      !(f.combo === 3 && f.style === 2 && f.lastMove === "body" && kind === "uppercut")) ||
      !["jab", "cross", "body"].includes(f.lastMove))
  ) {
    f.combo = f.chain = 0;
    f.lastMove = "";
  }
  const [start, duration, damage, range, side, kick, speed] = moves[kind];
  f.attack = { kind, time: 0, start, duration, side, special, kick, damage, range, skill, follow };
  // A committed opener shows the weight transfer. Confirmed links keep
  // their short startup so the defender cannot interrupt a true combo.
  if (!skill && !follow && !f.combo) {
    const extra = { high: 0.09, sweep: 0.1, uppercut: 0.075, heat: 0.105 }[kind] || 0;
    f.attack.start += extra;
    f.attack.duration += extra;
  }
  if (f.style === 3 && kind === "high" && !follow) f.attack.range += 0.17;
  if (kind === "jab") {
    f.repeated = f.jabPressure ? Math.min(2, f.repeated + 1) : 1;
    f.jabPressure = 3;
  } else if (!f.combo) f.repeated = f.jabPressure = 0;
  if (skill)
    Object.assign(f.attack, {
      start: profile.start,
      duration: profile.start + 0.41,
      damage: profile.damage,
      range: profile.range,
      armor: f.style === 1,
    });
  if (art) {
    Object.assign(f.attack, art, { art: true });
    announce(f, art.name);
  }
  if (follow) Object.assign(f.attack, { start: kick ? 0.14 : 0.08, range: 2.2 });
  const reply = !art && f.reply && kind === "jab";
  f.vx = f.face * (art ? art.speed : reply ? 6 : skill ? profile.speed : follow ? 7 : speed);
  if (reply) announce(f, "Return", 0.28);
  f.reply = 0;
  f.intent = "";
  f.buffer = 0;
  f.counter = 0;
  f.parry = 0;
}

function advance(f, rival, keys, dt) {
  for (const key of [
    "stun",
    "dodge",
    "cool",
    "chain",
    "buffer",
    "blocked",
    "parry",
    "counter",
    "skillTime",
    "noticeTime",
    "tapWindow",
    "dashCool",
    "backdash",
    "brace",
    "reply",
    "jabPressure",
  ])
    f[key] = Math.max(0, f[key] - dt);
  if (
    f.nextTap &&
    (keys.x || f.stun || f.knockdown || (!f.attack && !f.buffer) || (f.attack?.hit && !f.attack.clean))
  )
    f.nextTap = null;
  if (f.nextTap && f.attack?.clean && !f.buffer) {
    const key = f.nextTap;
    f.nextTap = null;
    press(f, key);
  }
  if (!f.chain) {
    f.combo = 0;
    f.lastMove = "";
  }
  f.vy -= 17 * dt;
  f.y = Math.max(0, f.y + f.vy * dt);
  if (!f.y) {
    f.vy = 0;
    if (f.launched && !f.airHits && !f.knockdown && f.reaction === "launch" && f.hardLanding) {
      f.knockdown = 0.66;
      f.hardLanding = false;
    }
    f.launched = false;
    f.airHits = 0;
  }
  f.duck += ((ducking(f) ? 1 : 0) - f.duck) * Math.min(1, dt * 22);
  f.low = false;
  // Count from the button edge, including time spent in hit stun.
  // Repeated taps still block but do not continuously renew the parry.
  if (keys.x && !f.guardAge) f.canParry = f.released >= 0.2 && !f.stun && !f.brace && !f.knockdown;
  f.released = keys.x ? 0 : f.released + dt;
  f.guardAge = keys.x ? f.guardAge + dt : 0;
  for (const button of ["a", "b", "y"]) {
    if (keys[button] && !f.held[button] && !f.buffer) press(f, button, keys);
    f.held[button] = !!keys[button];
  }
  f.guard = false;
  f.walk = 0;
  const pace = f.pace;
  f.pace = 0;
  f.x = clamp(f.x + f.vx * dt);
  f.vx *= Math.exp(-9 * dt);
  // Leave time to chord down with guard or kick, including a short tap.
  if (keys.down && !f.downHeld && !f.cool && !f.y && !f.attack && !f.stun) f.stepDelay = 0.065;
  f.downHeld = !!keys.down;
  if (keys.x || keys.b || f.buffer || f.stun || f.attack) f.stepDelay = 0;
  const dir = Math.abs(keys.move || 0) > 0.5 ? Math.sign(keys.move) : 0;
  const tap = dir && dir !== f.moveHeld;
  f.moveHeld = dir;
  if (f.knockdown) {
    const was = f.knockdown;
    f.knockdown = Math.max(0, was - dt);
    // One recovery decision. A retreat gives space but concedes ground.
    if (was > 0.24 && f.knockdown <= 0.24 && dir === -f.face) {
      f.vx = -f.face * 7;
      announce(f, "Retreat", 0.32);
    }
    f.rise = Math.min(1, (0.66 - f.knockdown) / 0.18, f.knockdown / 0.24);
    if (f.knockdown) return;
  }
  if (f.stun || f.launched) return;
  if (f.brace) {
    f.guard = true;
    f.low = !!keys.down;
    return;
  }

  if (f.reverse) {
    f.reverse = Math.max(0, f.reverse - dt);
    f.guard = true;
    if (!f.reverse) {
      f.stun = 0.31;
      f.reaction = "parry";
      announce(f, "Miss");
    }
    return;
  }
  if (f.attack) {
    if (
      f.attack.clean &&
      f.attack.kind === "uppercut" &&
      f.buffer &&
      f.intent !== "y" &&
      f.attack.time >= f.attack.start + 0.115
    ) {
      windup(f, f.intent);
      return;
    }
    if (f.attack.art && f.style === 2 && f.attack.time < 0.185 && f.attack.time + dt >= 0.185)
      f.vx = f.face * 13;
    f.attack.time += dt;
    // Cancel the recovery only on confirmed light hits. Sweeps stay
    // interruptible, so reading the low finisher still lets you jump.
    const next = f.buffer && selectMove(f, f.intent);
    // Only listed routes can cancel recovery. A second body kick or
    // another signature needs a fresh opening, even at the wall.
    const route =
      f.attack.kind === "jab"
        ? ["cross", "body", "high", "uppercut", "sweep"]
        : f.attack.kind === "cross"
          ? ["body", "hook", "high", "uppercut", "sweep"]
          : f.attack.kind === "body" && !f.attack.art
            ? ["uppercut", "sweep"]
            : [];
    const link =
      f.attack.clean &&
      next &&
      !keys.x &&
      route.includes(next) &&
      (f.combo < 3 || (f.style === 2 && f.combo === 3 && next === "uppercut"));
    const low = link && selectMove(f, f.intent) === "sweep";
    const recovery = link
      ? low
        ? f.attack.duration - 0.055
        : f.attack.start + 0.085
      : f.attack.duration;
    if (f.attack.time >= recovery) {
      if (!f.attack.clean) f.nextTap = null;
      f.attack = null;
    } else return;
  }
  if (f.dodge) return;
  f.face = rival.x > f.x ? 1 : -1;
  if (f.stepDelay) {
    f.stepDelay = Math.max(0, f.stepDelay - dt);
    if (f.stepDelay) return;
    f.dodge = 0.31;
    f.cool = 0.85;
    f.vx = -f.face * 3.3;
    return;
  }
  if (tap && !keys.x && !f.y && !f.dashCool && !f.buffer) {
    if (f.tapWindow && dir === f.tapDir) {
      f.vx = dir * (dir === f.face ? 9 : 7);
      f.dashCool = f.style === 0 && dir === f.face ? 0.32 : 0.48;
      if (dir === -f.face) f.backdash = 0.14;
      f.tapWindow = 0;
    } else {
      f.tapWindow = 0.24;
      f.tapDir = dir;
    }
  }
  const retreat =
    dir === -f.face &&
    !f.backdash &&
    !f.buffer &&
    rival.attack &&
    !rival.attack.hit &&
    Math.abs(f.x - rival.x) < 2.4;
  f.guard = (!!keys.x || !!retreat) && !f.y;
  if (f.guard) {
    f.low = !!keys.down;

    return;
  }
  if (keys.up && !f.y) f.vy = 6.1;
  if (f.buffer) windup(f, f.intent);
  if (!f.attack) {
    // Brake quickly on release and plant before changing direction.
    const axis = Math.max(-1, Math.min(1, keys.move || 0));
    const target = axis * roster[f.style].walk * (axis * f.face < 0 ? 0.76 : 1);
    const change = dt * (pace * target <= 0 ? 66 : 40);
    f.pace = pace + Math.max(-change, Math.min(change, target - pace));
    f.walk = Math.abs(f.pace) / roster[f.style].walk;
    f.x = clamp(f.x + f.pace * dt);
  }
}

function ducking(f) {
  return (
    f.low ||
    (f.style === 0 && f.attack?.art && f.attack.time >= 0.045 && f.attack.time < f.attack.start) ||
    (f.style === 3 && f.attack?.skill && f.attack.time < f.attack.start)
  );
}
function contact(f, rival) {
  const a = f.attack;
  if (!a || a.hit || a.time < a.start || a.time > a.start + 0.086 || (rival.dodge && a.kind !== "body"))
    return;
  if (
    rival.attack?.art &&
    rival.style === 2 &&
    rival.attack.time < 0.16 &&
    ["jab", "cross", "high", "hook"].includes(a.kind)
  )
    return false;
  if (ducking(rival) && ["jab", "cross", "high"].includes(a.kind)) return false;
  if (rival.knockdown || (rival.launched && rival.airHits >= 1)) return false;
  const dist = (rival.x - f.x) * f.face;
  if (a.kind === "sweep" && rival.y - f.y > 0.24) return false;
  return dist > 0 && dist < a.range && Math.abs(f.y - rival.y) < (a.special ? 1.3 : 0.85);
}

function hit(f, rival, attack, impact) {
  attack.hit = true;
  attack.contactGap = Math.abs(f.x - rival.x);
  const { special, kick, damage, kind } = attack;
  if (rival.reverse && !special && !(attack.skill && f.style === 3)) {
    rival.reverse = 0;
    rival.guard = false;
    f.attack = null;
    f.stun = 0.27;
    f.reaction = "parry";
    f.combo = f.chain = 0;
    windup(rival, "y", true);
    announce(rival, "Reversal!");
    impact(rival, true, false, false);
    return;
  }
  if (rival.attack?.armor && !special && kind !== "sweep" && rival.attack.time < rival.attack.start) {
    rival.attack.armor = false;
    f.score += Math.ceil(damage * 0.4) * 10;
    rival.hp = Math.max(0, rival.hp - Math.ceil(damage * 0.4));
    announce(rival, "Armor");
    impact(rival, true, false, kick);
    return;
  }
  rival.reverse = 0;
  const blocked =
    rival.guard &&
    !special &&
    !(attack.art && f.style === 1 && !rival.low) &&
    !(attack.skill && f.style === 3) &&
    (kind === "sweep") === rival.low;
  const parried =
    blocked &&
    rival.canParry &&
    rival.guardAge > 0 &&
    rival.guardAge < (rival.style === 2 ? 0.15 : 0.112);
  const juggle = rival.launched && rival.y > 0;
  const counter = rival.attack && rival.attack.time < rival.attack.start && !rival.attack.hit;
  const punish = rival.attack && !rival.attack.hit && rival.attack.time > rival.attack.start + 0.086;
  const scale = f.combo >= 3 ? 0.5 : 1;
  const amount = blocked
    ? kick && !parried
      ? 2
      : 0
    : juggle
      ? Math.ceil(damage * Math.min(0.62, scale))
      : Math.round(damage * scale) + (counter ? 3 : punish ? 4 : 0);
  rival.hp = Math.max(0, rival.hp - amount);
  f.score += amount * 10;
  if (!blocked) {
    attack.clean = true;
    if (juggle) {
      rival.airHits++;
      announce(f, "Air hit");
    } else if (punish) announce(f, "Punish");
    else if (counter) announce(f, "Interrupt");
    else if (kind === "sweep" && rival.guard) announce(f, "Guard break");
    else if (kind === "uppercut") announce(f, "Launch", 0.35);
    f.lastMove = kind;
    f.combo++;
    f.score += (f.combo - 1) * 35;
    f.chain = kind === "body" ? 0.61 : f.combo >= 3 || kick ? 0.45 : 0.57;
    if (f.human && f.combo < 3 && ["jab", "cross", "body"].includes(kind)) f.chain += 0.14;
    f.heat = Math.min(100, f.heat + (special ? 0 : kick ? 24 : 18));
    rival.heat = Math.min(100, rival.heat + 10);
    rival.reaction = kind === "uppercut" || kind === "high" || special ? "launch" : kind;
    rival.brace = rival.reply = 0;
    rival.buffer = 0;
    rival.dodge = 0;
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
                : 0.232;
    rival.combo = rival.chain = 0;
    rival.lastMove = "";
    if (juggle || kind === "sweep") {
      rival.hardLanding = false;
      rival.knockdown = 0.66;
      rival.stepDelay = 0;
    }
    if (juggle) {
      rival.vy = -2.5;
      rival.stun = 0.35;
    } else if (rival.reaction === "launch") {
      rival.hardLanding = special || kind === "uppercut";
      rival.launched = true;
      rival.vy = special ? 5 : kind === "uppercut" ? 4.65 : 3;
    }
  } else {
    f.combo = f.chain = 0;
    f.lastMove = "";
    rival.blocked = 0.31;
    rival.noticeTime = 0;
    if (!parried) {
      const heavy = ["high", "sweep", "uppercut", "hook"].includes(kind);
      rival.brace = heavy ? 0.105 : 0.075;
      rival.reply = heavy ? 0.225 : 0;
      if (heavy) announce(rival, "Guard · Punch", 0.225);
    }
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
    (attack.art && f.style === 3 && !blocked
      ? 13
      : parried
        ? 1.5
        : blocked
          ? rival.style === 1
            ? 1
            : 2.65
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
  if (
    !blocked &&
    Math.abs(rival.x) > 4.52 &&
    rival.x * f.face > 0 &&
    (kick || kind === "hook") &&
    !juggle
  ) {
    rival.vx = -f.face * 3.4;
    if (kind !== "body") rival.stun += 0.12;
    announce(f, "Wall hit");
  }
  impact(rival, blocked, special, kick);
}

export function step(players, inputs, dt, impact) {
  const [a, b] = players;
  advance(a, b, inputs[0], dt);
  advance(b, a, inputs[1], dt);
  // Both players spend heat after input processing, before contact.
  const mutual = a.escape && b.escape;
  for (const f of players) {
    if (!f.escape) continue;
    f.escape = false;
    f.heat -= 50;
    const rival = f === a ? b : a;
    f.stun = f.brace = f.reply = f.buffer = 0;
    f.guard = true;
    f.vx = -f.face * 6;
    announce(f, "Break away");
    if (mutual) continue;
    rival.attack = null;
    rival.reverse = 0;
    rival.buffer = rival.chain = rival.combo = 0;
    rival.lastMove = "";
    rival.vx = -rival.face * 8;
    rival.stun = 0.19;
    rival.reaction = "parry";
    impact(rival, true, false, false);
  }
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
