import * as T from "three";
import { box, ball, rod, ring, group, line, clamp, label } from "./kit.js";
import { athlete, palm } from "./meshes.js";
import { material } from "./surface.js";
import { wear } from "./wear.js";

export const tips = {
  fencing:
    "Move your phone forward or back to step. Sweep sideways on red. Hold A and thrust on green. Buttons: move left/right, B parries, A lunges.",
};
const ink = 0x112945,
  white = 0xfff3db,
  orange = 0xff562e,
  blue = 0x18c6cd,
  lime = 0xdcff46;
const smooth = T.MathUtils.smoothstep;

function piste(scene) {
  const deck = group(scene, 0, 1.03);
  box(deck, material("wood", 0xd5945b), 15, 0.47, 5.1, 0, -0.31);
  wear(deck, 0, -0.073, 0, 14.95, 5);
  box(deck, ink, 14.3, 0.118, 1.94, 0, -0.044);
  box(deck, material("steel", 0x73899b), 14, 0.03, 1.8, 0, 0.024);
  wear(deck, 0, 0.041, 0, 14, 1.8, "steel");
  box(deck, white, 0.038, 0.007, 1.8, 0, 0.044);
  for (const s of [-1, 1]) {
    const color = s < 0 ? orange : blue;
    box(deck, white, 14.15, 0.01, 0.042, 0, 0.042, s * 0.89);
    box(deck, color, 14.21, 0.039, 0.036, 0, -0.026, s * 0.97);
    box(deck, white, 0.061, 0.009, 1.8, 2 * s, 0.042);
    for (let j = 0; j < 7; j++) box(deck, color, 0.105, 0.008, 1.74, s * (5 + j * 0.285), 0.044);
    for (let j = -2; j <= 2; j++) {
      const x = j * 3.56;
      rod(deck, ink, 0.118, [x, -1.33, s * 2.42], [x, 0.38, s * 2.42]);
      rod(deck, white, 0.122, [x, 0.26, s * 2.42], [x, 0.32, s * 2.42]);
    }
    for (let j = 0; j < 2; j++) {
      const x = s * (3.25 + 2.68 * j);
      const tree = palm(j + s * 6);
      tree.position.set(x, 0.25, -1.98);
      tree.scale.setScalar(0.7);
      deck.add(tree);
      box(deck, color, 0.83, 0.56, 0.82, x, 0.18, -1.98);
      box(deck, white, 0.87, 0.075, 0.86, x, 0.435, -1.98);
    }
    rod(deck, white, 0.029, [s * 2.53, -0.07, -2.36], [s * 2.53, 2.6, -2.36]);
    box(deck, color, 0.455, 1.53, 0.029, s * 2.82, 1.76, -2.36);
    for (let j = 0; j < 3; j++)
      box(deck, white, 0.43, 0.075, 0.029, s * 2.82, 1.21 + 0.14 * j, -2.33).rotation.z = s * 0.22;
  }
  line(
    deck,
    white,
    Array.from({ length: 9 }, (_, i) => [(i - 4) * 1.78, 0.26 - (i % 2) * 0.22, -2.42]),
  );
  return deck;
}

function fencer(deck, dir, color) {
  const body = athlete(color);
  deck.add(body);
  body.rotation.y = (-dir * Math.PI) / 2;
  const head = body.userData.head;
  // Padded bib, dark mesh visor and a contrasting band to distinguish the two masks.
  ball(head, white, 0.16, 0, 0.127, -0.035).scale.set(0.177, 0.219, 0.2);
  ball(head, ink, 0.16, 0, 0.13, -0.115).scale.set(0.17, 0.192, 0.149);
  const trim = ring(head, color, 0.166, 0.013, 0, 0.13, -0.145);
  trim.scale.y = 1.1;
  for (let i = -3; i <= 3; i++) {
    line(
      head,
      0x526375,
      Array.from({ length: 9 }, (_, j) => {
        const a = (j - 4) * 0.31;
        return [
          0.17 * Math.cos(i * 0.26) * Math.sin(a),
          0.13 + 0.19 * Math.sin(i * 0.26),
          -0.117 - 0.15 * Math.cos(i * 0.26) * Math.cos(a),
        ];
      }),
    );
  }
  const blade = group(deck);
  const metal = new T.MeshStandardMaterial({ color: 0xb9d7ee, metalness: 0.53, roughness: 0.3 });
  rod(blade, ink, 0.024, [-0.12, 0, 0], [0.09, 0, 0]);
  ball(blade, metal, 0.091, 0.087).scale.set(0.051, 0.098, 0.098);
  rod(blade, color, 0.1, [0.068, 0, 0], [0.081, 0, 0]);
  rod(blade, white, 0.013, [0.11, 0, 0], [1.015, 0, 0]);
  ball(blade, color, 0.025, 1.017);
  const hand = body.userData.rightHand;
  ball(hand, white, 0.073).scale.set(0.069, 0.089, 0.076);
  const point = new T.Vector3();
  return (x, extension, angle, bob, lean, yaw = 0) => {
    body.position.set(x, 0.043 + bob, 0);
    body.rotation.z = 0;
    body.rotation.x = -lean;
    body.userData.pose("guard", 0.17 + extension * 0.59);
    hand.getWorldPosition(point);
    blade.position.copy(deck.worldToLocal(point));
    blade.rotation.set(0, dir === 1 ? yaw : Math.PI, angle, "YXZ");
  };
}

export function fencing({ scene, camera, note, finish, fx }) {
  const deck = piste(scene);
  const player = fencer(deck, 1, orange),
    rival = fencer(deck, -1, blue);
  const lights = [];
  for (let i = 0; i < 14; i++) {
    const s = i < 7 ? -1 : 1;
    lights.push(box(deck, ink, 0.139, 0.024, 0.069, s * (0.147 + (i % 7) * 0.18), 0.054, 0.758));
  }
  function cue(text, color) {
    const sign = label(deck, text, 0, 2.07, 0, 0.29, color);
    sign.visible = false;
    return sign;
  }
  const danger = cue("PARRY  B", "#ff7553"),
    opening = cue("LUNGE  A", "#dcff46");
  const high = cue("SWEEP HIGH", "#ff7553"),
    low = cue("SWEEP LOW", "#ff7553"),
    push = cue("THRUST", "#dcff46");
  const home = cue("YOU", "#ffe8bb");
  const guard = ring(deck, lime, 0.215, 0.015);
  const warning = ring(deck, orange, 0.225, 0.016);
  let left = -1.22,
    right = 1.22,
    wins = 0,
    losses = 0,
    points = 0,
    clock = 0,
    beat = 0,
    exchange = 0;
  let state = "approach",
    duration = 1.75,
    guardTime = 0,
    lunging = 0,
    recovery = 0;
  let strikeFrom = 0,
    counter = false,
    streak = 0,
    parries = 0,
    flash = 0,
    reply = 0;
  let lastSample,
    time = 0,
    resetAt = 0,
    rested = 0,
    foot = 0,
    bladeHeight = 0,
    bladeSide = 0,
    guardLine = 0,
    stamina = 1;
  const history = [];
  // A short history separates a quick sweep from a slow change of guard.
  // Require rest after a step so the braking impulse cannot take a step back.
  function readGesture(dt, pose, armed, practice) {
    time += dt;
    if (!pose) {
      history.length = 0;
      rested = foot = bladeHeight = bladeSide = 0;
      lastSample = undefined;
      return;
    }
    const blend = 1 - Math.exp(-18 * dt);
    bladeHeight += (clamp(-pose.pitch / 22, -1, 1) - bladeHeight) * blend;
    bladeSide += (clamp(pose.yaw / 35, -1, 1) - bladeSide) * blend;
    if (Math.abs(pose.forward) < 0.85) rested += dt;
    if (pose.seq === lastSample) return;
    lastSample = pose.seq;
    while (history.length && time - history[0].t > 0.19) history.shift();
    const sweep = history.some((h) => Math.abs(pose.yaw - h.yaw) >= 11);
    history.push({ t: time, yaw: pose.yaw });
    const force = pose.forward;
    const ready = rested >= 0.05 && time >= resetAt;

    if (time < resetAt || recovery || lunging || state === "touch") {
      rested = 0;
      history.length = 0;
      return;
    }
    let action;
    if (armed && sweep && state === "approach" && stamina > 0.55 && !practice) {
      // A feint draws an early attack. The rival can still be parried.
      stamina -= 0.22;
      exchange++;
      transition("windup", 0.47);
      history.length = 0;
      note("Feint");
      return;
    }
    if (!armed && sweep) {
      action = "parry";
    } else if (ready && Math.abs(force) > Math.max(1.45, Math.abs(pose.side), Math.abs(pose.up))) {
      if (!armed) {
        foot = Math.sign(force) * 0.19;
        action = "step";
      } else if (force >= 2.3) action = "thrust";
    }
    if (action) {
      history.length = 0;
      rested = 0;
      resetAt = time + (action === "step" ? 0.28 : 0.18);
    }
    return action;
  }
  function transition(next, seconds) {
    state = next;
    duration = seconds;
    beat = 0;
  }
  function reset() {
    left = -1.22;
    right = 1.22;
    recovery = guardTime = lunging = reply = 0;
    transition("approach", 1.94);
  }
  function touch(success) {
    if (success) {
      wins++;
      const value = 100 + (counter ? 50 : 0) + Math.min(3, streak) * 10;
      points += value;
      streak++;
      note((counter ? "Riposte" : "Touch") + "  +" + value, "bell");
    } else {
      losses++;
      streak = 0;
      note("Opponent touch", "miss");
    }
    lights[success ? wins - 1 : 6 + losses].material.color.set(success ? orange : blue);
    flash = success ? 1 : -1;
    fx("spark", success ? right - 0.14 : left + 0.14, 2.21, 0, 1.45);
    transition("touch", 1.2);
    guardTime = 0;
    lunging = 0;
    reply = 0;
  }
  return (dt, i) => {
    if (!i.practice) {
      clock += dt;
      beat += dt;
    }
    stamina = Math.min(1, stamina + dt * (recovery ? 0.08 : 0.34));
    const drill = readGesture(dt, i.pose, i.a, i.practice);
    const attackLine = exchange % 2 ? 1 : -1;
    recovery = Math.max(0, recovery - dt);
    guardTime = Math.max(0, guardTime - dt);
    if (clock >= 75) {
      finish(points, wins + " – " + losses + " · " + parries + " parries");
      return { score: points, stat: "Time", hint: "Bout over" };
    }
    if (state !== "touch") {
      if (!lunging) {
        const speed = guardTime ? 1.03 : 1.81;
        const stride = i.pose ? 2.3 * Math.sign(foot) * Math.min(Math.abs(foot), dt) : i.x * speed * dt;
        foot = Math.sign(foot) * Math.max(0, Math.abs(foot) - dt);
        left = clamp(left + stride, -4.8, Math.min(3.35, right - 1.47));
        if (!recovery && (i.alt || drill === "parry")) {
          guardLine = drill && Math.abs(bladeHeight) > 0.32 ? Math.sign(bladeHeight) : 0;
          guardTime = guardLine === attackLine ? 0.64 : 0.49;
          recovery = 0.81;
        } else if (!recovery && (i.pose ? drill === "thrust" : i.press || i.swing > 0.25)) {
          lunging = 0.48;
          foot = 0;
          recovery = i.pose ? 0.72 + (1 - stamina) * 0.6 : 0.84;
          if (i.pose) stamina = Math.max(0, stamina - 0.38);
          counter = state === "open" && reply === 1;
        }
      }
      if (lunging) {
        const before = lunging;
        lunging = Math.max(0, lunging - dt);
        if (before > 0.285) left = Math.min(right - 1.27, left + dt * 3.46);
        if (!i.practice && before > 0.285 && lunging <= 0.285) {
          if (right - left > 1.72) note("Out of reach", "miss");
          else if (state === "open" || (state === "approach" && right - left < 1.34)) touch(true);
          else {
            note("Blade blocked", "miss");
            fx("spark", (left + right) * 0.5, 2.33, 0, 0.65);
            right += 0.15;
            if (state === "approach") transition("windup", 0.54);
          }
        }
      }

      if (i.practice) {
        right = left + 2.02;
      } else if (state === "approach") {
        const goal = left + 2.02 + 0.29 * Math.cos(beat * 5.1);
        right = clamp(right + clamp(goal - right, -1.78 * dt, 1.2 * dt), left + 1.47, 4.85);
        if (beat >= duration) {
          exchange++;
          if (exchange % 4 === 3) {
            reply = 0;
            transition("open", 0.87);
          } else transition("windup", 0.54 + 0.19 * (exchange % 3));
        }
      } else if (state === "windup") {
        right += clamp(left + 2.03 - right, -1.85 * dt, 1.32 * dt);
        if (beat >= duration) {
          strikeFrom = right;
          transition("attack", Math.max(0.42, 0.49 - 0.007 * (wins + losses)));
        }
      } else if (state === "attack") {
        right = Math.max(left + 1.23, strikeFrom - 0.76 * smooth(beat / duration, 0.29, 0.98));
        if (beat >= duration) {
          if (right - left > 1.7) {
            note("Dodged", "hit");
            reply = 0;
            transition("open", 0.92);
          } else if (guardTime && guardLine !== -attackLine) {
            stamina = Math.min(1, stamina + 0.32);
            parries++;
            note("Parry!", "hit");
            fx("spark", (left + right) * 0.5, 2.34, 0, 0.95);
            reply = 1;
            guardTime = recovery = 0;
            transition("open", 0.91);
          } else touch(false);
        }
      } else if (state === "open") {
        right += dt * 0.32;
        if (beat >= duration && !lunging) {
          reply = 0;
          transition("approach", 1.1);
        }
      }
    } else if (beat >= duration) {
      if (wins >= 7 || losses >= 7) {
        finish(points, wins + " – " + losses + " · " + parries + " parries");
      } else reset();
    }
    const progress = clamp(beat / duration, 0, 1);
    const mid = (left + right) / 2;
    const attack = state === "attack" ? smooth(progress, 0.28, 0.93) : 0;
    const hold = state === "touch" ? 1 - smooth(progress, 0.22, 0.82) : 0;
    const stab = lunging ? Math.sin((Math.PI * lunging) / 0.48) : flash > 0 ? hold : 0;
    const thrust = attack + (flash < 0 ? hold : 0);
    const bob = 0.022 * Math.abs(Math.sin(clock * 6));
    player(
      left,
      stab,
      guardTime ? (guardLine < 0 ? -0.58 : 1.24) : 0.39 - 0.41 * stab + bladeHeight * 0.66 * (1 - stab),
      bob,
      0.23 * stab - (flash < 0 ? 0.22 * hold : 0),
      bladeSide * 0.56 * (1 - stab),
    );
    rival(
      right,
      thrust,
      state === "open"
        ? -0.68
        : state === "windup"
          ? attackLine > 0
            ? 0.86
            : -0.35
          : 0.43 - 0.46 * thrust + attackLine * 0.21 * attack,
      bob,
      0.24 * thrust - (flash > 0 ? 0.23 * hold : 0),
    );
    guard.visible = !!guardTime;
    guard.position.set(left + 0.65, 1.26, 0.13);
    warning.visible = state === "attack";
    warning.position.set(right, 1.22, 0.28);
    warning.scale.setScalar(1.9 - progress);
    danger.visible = !i.pose && state === "attack";
    opening.visible = !i.pose && state === "open";
    high.visible = !!i.pose && state === "attack" && attackLine > 0;
    low.visible = !!i.pose && state === "attack" && attackLine < 0;
    push.visible = !!i.pose && state === "open";
    for (const sign of [danger, opening, high, low, push]) sign.position.x = right;
    home.visible = clock < 1.3;
    home.position.x = left;
    const radius = 4.2 + Math.max(0, right - left - 2) * 0.56;
    camera.position.set(mid + 0.21, 2.62, radius);
    camera.lookAt(mid, 2.08, 0);
    const hint =
      state === "touch"
        ? "First to seven touches"
        : state === "open"
          ? right - left > 2.35
            ? "Close the gap → then tap A"
            : "Tap A to lunge"
          : state === "attack"
            ? guardTime
              ? "Guard up"
              : "Tap B to parry now"
            : state === "approach" && right - left > 2.51
              ? "Advance → into range"
              : "Wait for red, then tap B";
    return {
      score: points,
      stat: "You " + wins + "  ·  " + losses + " Rival · " + Math.ceil(75 - clock) + "s",
      drill,
      hint:
        !i.pose || state === "touch"
          ? hint
          : state === "open"
            ? "Hold A and thrust forward"
            : state === "attack"
              ? guardTime
                ? "Guard up"
                : "Sweep sideways now"
              : state === "windup"
                ? attackLine > 0
                  ? "Raise guard · Wait for red"
                  : "Lower guard · Wait for red"
                : i.a
                  ? "Push to lunge · Sweep to feint"
                  : "Move forward or back · Sweep on red",
      meter: state === "attack" || state === "open" ? progress : undefined,
      target: state === "attack" ? 0.65 : undefined,
    };
  };
}
