import { gesture as archeryGesture } from "./archery-gesture.js";
import { gesture as golfGesture } from "./golf-gesture.js";
import { gesture as discGesture } from "./disc-gesture.js";
import * as T from "three";
import { box, ball, rod, ring, group, line, clamp, label } from "./kit.js";
import { athlete, palm, pine } from "./meshes.js";
import { material } from "./surface.js";
import { wear } from "./wear.js";

export const tips = {
  archery:
    "Aim the sight ahead of the raft. Hold A and pull the phone toward you. Release at the mark. Gold scores 10.",
  golf: "Aim and set loft. With motion, hold A, tip back, then swing forward. With buttons, release A at the mark.",
  disc: "Aim through the rings. Hold A, wind up and snap sideways. With buttons, release A and steer.",
};
const red = 0xff4928,
  ink = 0x142e49,
  white = 0xfff6db,
  lime = 0xdfff51,
  gold = 0xffbe20;
const vec = (...a) => new T.Vector3(...a);
const glow = (color) => new T.MeshBasicMaterial({ color });
const flatRing = (p, c, r, t, ...pos) => {
  const o = ring(p, c, r, t, ...pos);
  o.rotation.x = -Math.PI / 2;
  return o;
};
function slab(p, c, r, h, x, y, z) {
  const o = new T.Mesh(
    new T.CylinderGeometry(r, r, h, 64),
    c.isMaterial ? c : new T.MeshStandardMaterial({ color: c }),
  );
  o.position.set(x, y, z);
  o.receiveShadow = o.castShadow = true;
  p.add(o);
  return o;
}
function pennant(p, x, y, z) {
  rod(p, white, 0.035, [x, 0, z], [x, y, z]);
  ball(p, gold, 0.075, x, y, z);
  const flag = group(p, x, y - 0.1, z);
  for (let i = 0; i < 5; i++)
    box(
      flag,
      i === 1 ? white : red,
      0.23,
      0.59 - 0.105 * i,
      0.04,
      0.112 + i * 0.218,
      0,
      0.06 * Math.sin(i),
    );
  return flag;
}
function deck(scene, width) {
  box(scene, ink, width, 0.56, 6, 0, 0.6, 1);
  const wood = material("wood", 0xd89760);
  for (let i = 0; i < 15; i++) box(scene, wood, width, 0.12, 0.39, 0, 0.94, -1.8 + 0.4 * i);
  wear(scene, 0, 1.002, 1, width, 6);
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.19);
    for (const z of [-1.7, 1.7]) {
      rod(scene, ink, 0.13, [x, 0, z], [x, 1.55, z]);
      rod(scene, red, 0.14, [x, 1.32, z], [x, 1.49, z]);
    }
    line(scene, white, [
      [x, 1.39, -1.7],
      [x, 1.16, 0],
      [x, 1.39, 1.7],
    ]);
    box(scene, white, 0.07, 0.01, 5.8, x - s * 0.3, 1.005, 1);
  }
}
function range(scene) {
  deck(scene, 5);
  for (const s of [-1, 1]) {
    for (const z of [-5, -11, -17, -23]) {
      const x = s * (3.1 - z * 0.22);
      slab(scene, ink, 0.34, 0.28, x, 0.08, z);
      slab(scene, red, 0.28, 0.16, x, 0.28, z);
      ball(scene, white, 0.137, x, 0.4, z);
    }
  }
  const raft = group(scene);
  for (const s of [-1, 1]) {
    rod(raft, red, 0.32, [s * 1.57, 0.08, -1.5], [s * 1.57, 0.08, 1.3]);
    rod(raft, white, 0.33, [s * 1.57, 0.08, 0.7], [s * 1.57, 0.08, 0.95]);
    rod(raft, ink, 0.094, [s * 1.11, 0.37, -1.3], [s * 0.65, 2.85, -0.3]);
    rod(raft, ink, 0.094, [s * 1.11, 0.37, 0.53], [s * 0.65, 2.85, -0.3]);
  }
  box(raft, material("wood", 0xd7905d), 4.4, 0.22, 2.6, 0, 0.4, 0);
  const flag = pennant(raft, 2, 3.5, -0.8);
  const face = group(raft, 0, 2.34, 0);
  face.rotation.x = Math.PI / 2;
  slab(face, ink, 1.68, 0.29, 0, -0.18, 0);
  [white, ink, 0x2aa4e8, red, gold].forEach((c, i) => {
    slab(face, c, 1.6 - i * 0.32, 0.02, 0, i * 0.014, 0);
    flatRing(face, i === 1 ? white : ink, 1.44 - i * 0.32, 0.008, 0, 0.012 + i * 0.014, 0);
  });
  const bow = group(scene, -0.24, 2.27, 0.18);
  const strings = [];
  for (const s of [-1, 1]) {
    rod(bow, ink, 0.033, [0, 0, 0], [0, s * 0.2, 0]);
    rod(bow, gold, 0.031, [0, s * 0.15, 0], [0, s * 0.19, 0]);
    rod(bow, red, 0.026, [0, s * 0.2, 0], [-0.08, s * 0.51, 0.06]);
    rod(bow, ink, 0.018, [-0.08, s * 0.51, 0.06], [-0.08, s * 0.78, 0.22]);
    strings.push(
      line(bow, white, [
        [-0.08, s * 0.78, 0.22],
        [0, 0, 0.33],
      ]),
    );
  }
  const arrow = group(scene);
  rod(arrow, ink, 0.015, [0, 0, 0], [0, 0, 1.04]);
  box(arrow, lime, 0.12, 0.019, 0.19, 0, 0, 0.9);
  box(arrow, red, 0.019, 0.12, 0.19, 0, 0, 0.9);
  const sight = group(scene);
  ring(sight, glow(ink), 0.196, 0.039);
  ring(sight, glow(lime), 0.196, 0.019, 0, 0, 0.04);
  ball(sight, glow(white), 0.032, 0, 0, 0.04);
  return { goal: raft, shot: arrow, flag, sight, bow, strings };
}
function links(scene) {
  const grass = material("grass", 0x77b745);
  const rock = material("concrete", 0xb98563);
  slab(scene, rock, 6.2, 2, 0, -0.1, 3);
  slab(scene, grass, 6, 0.17, 0, 0.915, 3);
  wear(scene, 0, 1.005, 1, 6, 5, "grass");
  for (const s of [-1, 1]) {
    ball(scene, red, 0.125, s * 1.46, 1.09, 0.1);
    const tree = pine(s + 4);
    tree.position.set(s * 4.6, 0.92, 1);
    scene.add(tree);
  }
  const goal = group(scene);
  slab(goal, rock, 9.57, 1.65, 0, -0.04, 0);
  slab(goal, grass, 9, 0.29, 0, 0.835, 0);
  slab(goal, material("grass", 0x9fcf51), 7, 0.06, 0, 0.97, 0);
  for (const r of [1, 3, 6]) flatRing(goal, white, r, 0.026, 0, 1.008, 0);
  slab(goal, ink, 0.21, 0.014, 0, 1.012, 0);
  const flag = pennant(goal, 0, 4, 0);
  for (let i = 0; i < 6; i++) {
    const tree = i % 2 ? pine(i + 1) : palm(i + 3);
    tree.position.set(Math.sin(i * 0.56 - 1.4) * 8.42, 0.89, -Math.cos(i * 0.56 - 1.4) * 8.42);
    goal.add(tree);
  }
  const player = athlete(red);
  scene.add(player);
  player.position.set(-0.98, 1, 0.05);
  player.rotation.y = -Math.PI / 2;
  const club = group(scene);
  rod(club, 0xabbfd8, 0.018, [0, 0, 0], [0, -1, 0]);
  box(club, ink, 0.18, 0.09, 0.09, 0, -1, 0);
  rod(scene, white, 0.016, [0, 1, 0], [0, 1.08, 0]);
  const shot = ball(scene, white, 0.066);
  return { goal, flag, shot, player, club };
}
function course(scene) {
  deck(scene, 7);
  const pad = group(scene);
  slab(pad, ink, 5.2, 1, 0, 0.32, 0);
  slab(pad, material("rubber", red), 5, 0.19, 0, 0.9, 0);
  slab(pad, 0x1d91a6, 3.47, 0.03, 0, 1, 0);
  slab(pad, lime, 1.54, 0.025, 0, 1.02, 0);
  for (const r of [1.54, 3.5, 4.9]) flatRing(pad, white, r, 0.058, 0, 1.024, 0);
  const flag = pennant(pad, 0, 3, -4.6);
  const hoops = [1, 2].map((n) => {
    const hoop = group(scene);
    ring(hoop, ink, 1.83, 0.161);
    const rim = ring(hoop, glow(gold), 1.81, 0.094, 0, 0, 0.113);
    label(hoop, String(n), 0, 2.45, 0, 0.92);
    for (const s of [-1, 1]) {
      rod(hoop, white, 0.042, [s * 1.86, 0, 0], [s * 2.6, -3.45, 0]);
      box(hoop, red, 0.48, 0.16, 0.41, s * 1.86, 0, 0);
      ball(hoop, red, 0.41, s * 2.6, -3.45, 0);
    }
    return { hoop, rim };
  });
  const player = athlete(0x00adc1);
  player.position.set(-0.72, 1, 0.35);
  scene.add(player);
  const shot = group(scene);
  slab(shot, white, 0.203, 0.042, 0, 0, 0);
  flatRing(shot, red, 0.193, 0.029);
  flatRing(shot, ink, 0.12, 0.013, 0, 0.027, 0);
  box(shot, red, 0.12, 0.012, 0.04, 0.06, 0.029, 0);
  return { goal: pad, flag, shot, player, hoops };
}

export const archery = (ctx) => round(ctx, "archery", range(ctx.scene));
export const golf = (ctx) => round(ctx, "golf", links(ctx.scene));
export const disc = (ctx) => round(ctx, "disc", course(ctx.scene));

function round({ scene, camera, fx, note, finish }, sport, props) {
  const { goal, shot, player, flag, club, sight, bow, strings, hoops } = props;
  const arrow = sport === "archery",
    golf = sport === "golf",
    disc = sport === "disc";
  const origin = vec(0, arrow ? 2.34 : golf ? 1.146 : 2.42, 0);
  const floor = golf ? 1.066 : 1.045;
  const gravity = disc ? 4.2 : 9.81; // Lift offsets part of the disc's weight.
  const path = group(scene);
  const dots = Array.from({ length: arrow ? 0 : 18 }, (_, i) =>
    ball(path, glow(i % 3 ? white : lime), 0.035 + 0.005 * i),
  );
  const mark = arrow ? sight : flatRing(path, glow(lime), 0.51, 0.063);
  const position = shot.position,
    velocity = vec(),
    forward = vec(0, 0, -1);
  const look = vec(),
    eye = vec(),
    hand = vec(),
    estimate = vec(),
    clubEnd = vec();
  const right = vec(1, 0, 0),
    down = vec(0, -1, 0);
  let score = 0,
    index = 0,
    clock = 0,
    mode,
    elapsed,
    draw,
    power,
    x,
    y,
    distance,
    wind,
    goalX,
    bank,
    bonus,
    report;

  let recognize, stroke, committed, spinRate;
  function reset() {
    recognize = (arrow ? archeryGesture : golf ? golfGesture : discGesture)();
    committed = false;
    stroke = undefined;
    spinRate = 1;
    mode = "aim";
    elapsed = draw = power = x = y = bank = bonus = 0;
    distance = (
      arrow ? [12, 15, 17, 19, 21, 24] : golf ? [21, 27, 32, 25, 35, 38] : [19, 22, 24, 21, 26, 28]
    )[index];
    goalX = [0, 2, -3, 4, -4, 2][index];
    wind = [1, -2, 3, -4, 4, -5][index];
    goal.position.set(goalX, 0, -distance);
    hoops?.forEach(({ hoop, rim }, j) => {
      const fraction = j ? 0.67 : 0.34;
      const bend = [0, 0.65, -1, 0.96, -1.23, 1.36][index];
      hoop.position.set(goalX * fraction + bend, 3.45, -distance * fraction);
      rim.material.color.set(gold);
    });
    position.copy(origin);
    report = "";
  }
  // The guide and the projectile use the same initial velocities and accelerations.
  function launch(p, v) {
    if (arrow) {
      const speed = 14 + 24 * p;
      const time = distance / 33.2;
      v.set((speed * x) / distance, (speed * (y + (gravity * time * time) / 2)) / distance, -speed);
    } else if (golf) {
      const a = ((36 + y * 13) * Math.PI) / 180,
        speed = 9 + 12 * p;
      v.set(Math.sin(x) * Math.cos(a), Math.sin(a), -Math.cos(x) * Math.cos(a)).multiplyScalar(speed);
    } else {
      const speed = 6 + 14 * p;
      v.set(speed * Math.sin(x), 2.67 + y * 1.2, -speed * Math.cos(x));
    }
  }
  function drift() {
    return wind * (arrow ? 0.83 : golf ? 0.29 : 0.42 / spinRate) + bank * 5;
  }
  function flightTime(v) {
    return arrow
      ? distance / -v.z
      : (v.y + Math.sqrt(v.y * v.y + 2 * gravity * (origin.y - floor))) / gravity;
  }
  function guide() {
    if (arrow) return 0.8;
    // Include first bounce and friction on the green when estimating carry.
    let lo = 0,
      hi = 1;
    const v = estimate;
    const required = disc ? distance : Math.hypot(distance, goalX);
    for (let n = 0; n < 9; n++) {
      const mid = (lo + hi) * 0.5;
      launch(mid, v);
      const horizontal = Math.hypot(v.x, v.z);
      const range = disc
        ? -v.z * flightTime(v)
        : horizontal * (flightTime(v) + (0.4 * 2 * 0.16 * v.y) / gravity) + (0.24 * horizontal) ** 2 / 6;
      if (range < required) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  function predict(p) {
    launch(p, velocity);
    const time = flightTime(velocity);
    function trace(o, t) {
      o.position.copy(origin).addScaledVector(velocity, t);
      o.position.x += (drift() * t * t) / 2;
      o.position.y -= (gravity * t * t) / 2;
    }
    dots.forEach((o, i) => trace(o, (time * (i + 1)) / 19));
    trace(mark, time);
    if (arrow) mark.position.z += 0.19;
  }
  function resolve(points, text, water = false) {
    score += points;
    mode = "review";
    elapsed = 0;
    report = text + "  ·  " + (points + bonus) + " pts";
    note(text + "  +" + points, water ? "splash" : points >= 10 ? "bell" : points ? "hit" : "miss");
    fx(water ? "spray" : points ? "spark" : "dust", position.x, position.y, position.z, 1);
  }
  function radius() {
    return Math.hypot(position.x - goalX, position.z + distance);
  }
  function fly(dt) {
    if (mode === "roll") {
      position.addScaledVector(velocity, dt);
      velocity.setLength(Math.max(0, velocity.length() - 3 * dt));
      const r = radius();
      if (r < 0.22) {
        position.y = 1;
        resolve(100, "In the cup");
      } else if (r > 9) mode = "fall";
      else if (velocity.length() < 0.01)
        resolve(Math.max(1, Math.round(80 - r * 9)), r.toFixed(1) + " m away");
      return;
    }
    const oldZ = position.z;
    const ax = mode === "flight" ? drift() : 0;
    position.addScaledVector(velocity, dt);
    position.x += ax * dt * dt * 0.5;
    position.y -= gravity * dt * dt * 0.5;
    velocity.x += ax * dt;
    velocity.y -= gravity * dt;
    if (arrow) {
      shot.quaternion.setFromUnitVectors(forward, hand.copy(velocity).normalize());
      if (position.z <= -distance && mode === "flight") {
        const r = Math.hypot(position.x - goal.position.x, position.y - goal.position.y - 2.34);
        if (r <= 1.6) {
          position.z = -distance + 0.07;
          const points = Math.max(1, 10 - Math.floor(r / 0.16));
          resolve(points, points === 10 ? "Bullseye" : r.toFixed(2) + " m off");
          return;
        }
        mode = "fall";
      }
    }
    if (disc) {
      shot.rotation.y += dt * 18 * spinRate;
      shot.rotation.z = -bank * 0.58;
      for (const { hoop, rim } of hoops) {
        const h = hoop.position;
        if (oldZ > h.z && position.z <= h.z) {
          const pass = Math.hypot(position.x - h.x, position.y - h.y) < 1.48;
          rim.material.color.set(pass ? lime : red);
          if (pass) {
            score += 15;
            bonus += 15;
            note("Clean hoop  +15", "hit");
            fx("spark", position.x, position.y, position.z, 1);
          } else note("Wide of hoop", "miss");
        }
      }
    }
    if (!arrow && mode !== "fall" && position.y <= floor && velocity.y < 0) {
      const r = radius();
      if (r > (disc ? 5 : 9)) mode = "fall";
      else if (disc) {
        shot.rotation.z = 0;
        resolve(r < 1.54 ? 50 : r < 3.5 ? 30 : 15, r < 1.54 ? "Center pad" : "On deck");
      } else {
        position.y = floor;
        fx("grass", position.x, 1, position.z, 0.5);
        if (mode === "flight") {
          mode = "bounce";
          velocity.multiplyScalar(0.4);
          velocity.y *= -0.4;
        } else {
          mode = "roll";
          velocity.y = 0;
          velocity.multiplyScalar(0.6);
        }
      }
    }
    if (position.y <= 0) resolve(0, "In the sea", true);
  }
  function animate(dt) {
    const aiming = mode === "aim";
    path.visible = aiming;
    flag.scale.x = Math.sign(wind) * (0.74 + 0.1 * Math.abs(wind));
    flag.rotation.y = 0.18 * Math.sin(clock * 9);
    if (arrow) {
      bow.visible = sight.visible = aiming;
      if (aiming) {
        strings.forEach((s) => {
          const a = s.geometry.attributes.position;
          a.setXYZ(1, 0.024, 0.07, 0.39 + power * 0.44);
          a.needsUpdate = true;
        });
        position
          .set(-0.216, 2.34, 0.57 + power * 0.44)
          .addScaledVector(hand.copy(velocity).normalize(), 1.04);
        shot.quaternion.setFromUnitVectors(forward, hand.copy(velocity).normalize());
      }
    } else {
      player.userData.pose(
        golf ? "swing" : "throw",
        aiming ? 0.48 - power * 0.34 : Math.min(0.98, 0.48 + elapsed * 2),
      );
      player.userData.rightHand.getWorldPosition(hand);
      if (golf) {
        club.position.copy(hand);
        const t = aiming ? -(stroke?.club ?? power) * 1.35 : Math.min(1.5, elapsed * 5);
        const end = clubEnd.set(-0.03, 1.08, 0).sub(hand);
        end.applyAxisAngle(right, t);
        club.scale.y = end.length();
        club.quaternion.setFromUnitVectors(down, end.normalize());
      } else if (aiming) {
        position.copy(hand);
        shot.rotation.set(0, clock, -bank * 0.58);
      }
    }
    if (aiming) {
      eye.set(arrow ? 0 : 0.32, arrow ? 2.58 : golf ? 3.45 : 2.95, arrow ? 2.12 : golf ? 4.3 : 3.3);
      look.set(0, arrow ? 2.34 : golf ? 1.62 : 2.58, arrow ? -distance : -6);
    } else {
      eye.copy(position);
      eye.x += arrow ? 0.61 : 1.4;
      eye.y += arrow ? 0.64 : golf ? 2.94 : 1.52;
      eye.z += arrow ? 4.85 : 4.7;
      look.copy(position);
      if (!arrow && mode === "flight") look.y -= 0.83;
    }
    const blend = aiming ? 1 : 1 - Math.exp(-dt * (arrow ? 8 : 6));
    camera.position.lerp(eye, blend);
    camera.lookAt(look);
  }
  reset();
  predict(guide());
  animate(0);
  return (dt, input) => {
    clock += dt;
    elapsed += dt;
    if (arrow && mode !== "review") {
      goal.position.x = goalX + (0.24 + 0.13 * index) * Math.sin(clock * 1.47);
      goal.position.y = 0.21 * Math.sin(clock * 2.55);
    }
    if (mode === "aim") {
      if (!input.pose && stroke) {
        recognize = (arrow ? archeryGesture : golf ? golfGesture : discGesture)();
        bank = draw = 0;
      }
      stroke = input.pose ? recognize(dt, input, guide()) : undefined;
      if (input.cancel) draw = 0;
      if (input.alt) x = y = draw = 0;
      const limit = arrow ? 7 : 0.49;
      if (!stroke?.lock && input.motion) {
        // A stationary wrist must hold a stationary sight, even off center.
        x = input.x * limit + (stroke?.shake || 0);
        y = -input.y * (arrow ? (input.y > 0 ? 2 : 3) : 1);
      } else if (!input.motion) {
        x = clamp(x + input.x * dt * (arrow ? 3.35 : 0.41), -limit, limit);
        y = clamp(y - input.y * dt * (arrow ? 2.3 : 1.13), arrow ? -2 : -1, arrow ? 3 : 1);
      }
      if (stroke) {
        bank = stroke.curve || 0;
        spinRate = disc ? 0.65 + 0.65 * (stroke.spin ?? 0.54) : 1;
        power = stroke.power;
        if (stroke.fire) {
          committed = true;
          note(arrow ? "Released" : golf ? "Contact" : "Away");
        }
      } else {
        if (input.a || input.press) draw += dt;
        power = 1 - Math.abs(1 - ((draw * 0.83) % 2));
        const swing = input.swing > 0.25;
        if ((input.release && draw > 0) || swing) {
          if (swing && !draw) {
            // A small natural flick should land near the predicted distance.
            // Keep softer and harder shots useful for wind and carry.
            const delta = input.swing - 0.7;
            const offset = Math.sign(delta) * Math.max(0, Math.abs(delta) - 0.055);
            power = clamp(guide() + offset * (disc ? 0.43 : 0.55), 0, 1);
          } else if (draw < 0.12) power = Math.max(0, guide() - 0.09);
          if (disc) bank = clamp(input.spin || 0, -1, 1);
          mode = "flight";
        }
      }
      if (stroke?.fire || mode === "flight") {
        mode = "flight";
        elapsed = 0;
        position.copy(origin);
        launch(power, velocity);
      } else predict(stroke ? power || guide() : draw >= 0.12 ? power : guide());
    } else if (mode === "review") {
      stroke = undefined;
      if (elapsed > 1.46) {
        if (index === 5) {
          mode = "done";
          finish(score, score + " / " + (arrow ? 60 : golf ? 600 : 480) + " points");
        } else {
          index++;
          reset();
          predict(guide());
        }
      }
    } else if (mode !== "done") {
      stroke = undefined;
      if (disc && !committed) bank += ((input.x || input.spin || 0) - bank) * Math.min(1, dt * 5);
      fly(dt);
    }
    animate(dt);
    const aiming = mode === "aim";
    const stat =
      index + 1 + "/6  ·  " + distance + " m  ·  " + (wind < 0 ? "← " : "→ ") + Math.abs(wind) + " m/s";
    const prompt = arrow
      ? "Lead the moving gold center"
      : golf
        ? "Loft " + Math.round(36 + y * 13) + "°"
        : "Aim through both hoops";
    const hint = aiming
      ? input.locked
        ? golf
          ? "Aim locked · Flick up or down"
          : "Aim locked · Flick sideways"
        : draw
          ? "Release at the mark"
          : prompt + (input.flickMode ? "  ·  Hold A to lock" : "  ·  Hold A to charge")
      : report ||
        (disc && !committed
          ? "Steer left or right"
          : mode === "roll"
            ? "Rolling to the cup"
            : "In flight");
    return {
      score,
      stat,
      drill: stroke?.drill,
      hint: aiming && stroke ? stroke.hint : hint,
      ...(aiming && !input.flickMode ? { meter: power, target: guide() } : {}),
    };
  };
}
