import * as T from "three";
import { box, ball, rod, ring, group, line, clamp, label } from "./kit.js";
import { athlete, palm } from "./meshes.js";
import { material } from "./surface.js";
import { wear } from "./wear.js";

export const tips = {
  basketball:
    "Slide to center the dot. Hold A, lift and snap your wrist forward. With buttons, release A at the mark. B toggles bank shots.",
  tennis:
    "Slide the phone left or right. Hold A, then flick at the bounce. With buttons, tap A to hit and B to aim.",
  bowling:
    "Slide the phone sideways. Hold A, dip and flick up. Twist for hook. With buttons, tap A and steer.",
};
const cream = 0xfff2d1,
  navy = 0x102744,
  red = 0xff512b,
  lime = 0xceff38,
  aqua = 0x22c7ba;
const tau = Math.PI * 2;
const flat = (parent, c, r, t, x, y, z) => {
  const o = ring(parent, c, r, t, x, y, z);
  o.rotation.x = -Math.PI / 2;
  return o;
};
function pier(scene, w, d) {
  const floor = group(scene, 0, 0.89);
  box(floor, material("wood", 0xd49257), w, 0.42, d, 0, -0.21);
  wear(floor, 0, 0.001, 0, w, d);
  for (const s of [-1, 1]) {
    box(floor, navy, 0.15, 0.42, d, (s * w) / 2, -0.16);
    box(floor, cream, 0.16, 0.03, d, (s * w) / 2, 0.052);
    for (let i = -2; i <= 2; i++) {
      const x = s * (w * 0.5 + 0.11),
        z = i * d * 0.237;
      rod(floor, navy, 0.13, [x, -1.2, z], [x, 0.57, z]);
      rod(floor, red, 0.14, [x, 0.43, z], [x, 0.53, z]);
    }
    const x = s * (w * 0.5 + 0.11);
    line(
      floor,
      cream,
      Array.from({ length: 9 }, (_, i) => [x, 0.4 - 0.19 * (i % 2), (i - 4) * d * 0.1185]),
    );
    const plant = palm(3 + s);
    plant.position.set(s * (w / 2 - 0.57), 0.31, -d / 2 + 0.57);
    plant.scale.setScalar(0.77);
    floor.add(plant);
    box(floor, red, 0.84, 0.48, 0.84, plant.position.x, 0.24, plant.position.z);
  }
  return floor;
}

export function basketball({ scene, camera, fx, note, finish }) {
  const floor = pier(scene, 12, 13),
    h = 3.05,
    z = -4,
    R = 0.298;
  box(floor, material("rubber", 0x187384), 10.6, 0.025, 11.8, 0, 0);
  wear(floor, 0, 0.014, 0, 10.6, 11.8, "rubber");
  box(floor, red, 3.7, 0.01, 5.35, 0, 0.017, -2.95);
  for (const s of [-1, 1]) {
    for (const [x, length, at] of [
      [1.85, 5.35, -2.95],
      [5, 11.25, 0],
    ])
      box(floor, cream, 0.049, 0.013, length, s * x, 0.024, at);
    box(floor, cream, 10, 0.013, 0.049, 0, 0.024, s * 5.625);
    box(floor, cream, 3.7, 0.013, 0.049, 0, 0.024, -0.28);
    rod(floor, navy, 0.043, [0, 2.55, z - 1.36], [s * 0.86, 3.58, z - 0.57]);
    box(floor, cream, 0.036, 1.26, 0.06, s * 1.03, 3.55, z - 0.56);
    box(floor, cream, 2.1, 0.036, 0.06, 0, 3.55 + s * 0.62, z - 0.56);
    box(floor, cream, 0.035, 0.53, 0.02, s * 0.36, 3.365, z - 0.52);
    box(floor, cream, 0.75, 0.035, 0.02, 0, 3.365 + s * 0.26, z - 0.52);
  }
  flat(floor, cream, 1.48, 0.022, 0, 0.032, -0.28);
  line(
    floor,
    cream,
    Array.from({ length: 81 }, (_, i) => [
      5 * Math.sin(i * 0.033 - 1.32),
      0.035,
      z + 5 * Math.cos(i * 0.033 - 1.32),
    ]),
  );
  box(floor, navy, 0.22, 3.6, 0.22, 0, 1.8, z - 1.36);
  box(floor, red, 0.47, 1.75, 0.47, 0, 0.88, z - 1.36);
  box(floor, navy, 0.18, 0.16, 0.84, 0, 3.5, z - 0.94);
  box(
    floor,
    new T.MeshStandardMaterial({ color: 0x93dded, transparent: true, opacity: 0.32 }),
    2.07,
    1.24,
    0.045,
    0,
    3.55,
    z - 0.56,
  );
  box(floor, red, 0.25, 0.06, 0.25, 0, h, z - 0.415);
  flat(floor, red, R, 0.026, 0, h, z);
  const net = group(floor, 0, h, z);
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    for (const s of [-1, 1])
      line(
        net,
        cream,
        [0, 0.5, 1].map((k) => [
          (R - 0.1 * k) * Math.cos(a + s * k),
          -0.45 * k,
          (R - 0.1 * k) * Math.sin(a + s * k),
        ]),
      );
  }
  flat(net, cream, 0.198, 0.009, 0, -0.45, 0);
  const player = athlete(),
    orb = group(floor),
    dot = ball(floor, lime, 0.06);
  floor.add(player);
  ball(orb, 0xff7625, 0.133);
  for (let i = 0; i < 3; i++)
    ring(orb, navy, 0.132, 0.004).rotation.set(i === 1 ? 1.57 : 0, i === 2 ? 1.57 : 0, 0);
  const marks = [
    [0, 1],
    [-2.9, -0.7],
    [3.2, -0.5],
    [-1.6, 2],
    [3.6, 0.7],
    [-3.75, 0.46],
    [0, 2.8],
    [2.9, 2.5],
    [-3.4, 2.8],
    [0, 3.7],
  ];
  const pad = flat(floor, lime, 0.51, 0.027, 0, 0.046, 0);
  const vel = new T.Vector3(),
    p = orb.position;
  let shot,
    previousX = 0,
    armedByPhone = false,
    backspin = 7;
  let score = 0,
    sunk = 0,
    index = 0,
    charge = 0,
    aim = 0,
    bank = false,
    flight = 0,
    bounced = false,
    result = "",
    clock = 0;
  function setup() {
    const [x, v] = marks[index];
    player.position.set(x, 0.035, v);
    player.rotation.y = Math.atan2(x, v - z);
    pad.position.set(x, 0.046, v);
    aim = index ? Math.sign(x || 1) * 0.39 : 0;
    charge = 0;
    flight = 0;
    bounced = false;
    result = "";
    bank = false;
    camera.position.set(x * 0.85 + 1.74, 3.46, v + 5.21);
    camera.lookAt(x * 0.41, 2.99, (v + z) * 0.5);
  }
  setup();
  return (dt, i) => {
    clock += dt;
    let drill;
    const [x, v] = marks[index],
      distance = Math.hypot(x, v - z);
    if (i.alt && !flight) bank = !bank;
    const target = 0.29 + distance * 0.058 + (bank ? 0.055 : 0);
    if (!flight) {
      aim = i.motion
        ? i.x + (index ? Math.sign(x || 1) * 0.39 : 0)
        : clamp(aim + i.x * dt * 0.96, -1, 1);
      let release = false;
      if (!i.a || !i.pose || i.cancel) shot = undefined;
      if (i.a && i.pose) armedByPhone = true;
      player.position.x = x + (i.pose ? i.x * 0.6 : 0);
      player.rotation.y = Math.atan2(player.position.x, v - z);
      if (i.pose) {
        const { pitch, yaw, seq, up } = i.pose;
        if (!i.a && Math.abs(i.x - previousX) > 0.04) {
          drill = "move";
          previousX = i.x;
        }
        charge = 0;
        if (i.a && !i.cancel) {
          shot ??= { pitch, yaw, lift: 0, samples: [], peak: 0 };
          if (shot.seq !== seq) {
            shot.seq = seq;
            // An upward acceleration or a small tilt back can start the lift.
            // A forward snap alone cannot release the ball.
            if (!shot.lift && (up > 1.25 || shot.pitch - pitch > 8)) {
              shot.lift = clock;
              drill = "lift";
            }
            if (shot.lift) {
              const age = clock - shot.lift;
              if (age < 0.45) shot.peak = Math.max(shot.peak, up, (shot.pitch - pitch) / 5);
              shot.samples = shot.samples.filter((s) => clock - s.t <= 0.17);
              const low = Math.min(pitch, ...shot.samples.map((s) => s.pitch));
              shot.samples.push({ t: clock, pitch });
              if (age >= 0.07 && pitch - low >= 10) {
                release = true;
                drill = "shoot";
                backspin = clamp(4 + (pitch - low) * 0.45, 7, 16);
                aim += clamp((yaw - shot.yaw) * 0.012, -0.38, 0.38);
              }
            }
          }
          if (shot.lift) charge = clamp(0.41 + shot.peak * 0.057, 0, 1);
        }
      } else if (i.cancel) charge = 0;
      else if (i.a) charge += dt * 0.73;
      const power = 1 - Math.abs(1 - (charge % 2));
      player.userData.pose("jump", 0.095 + power * 0.085);
      p.set(player.position.x - 0.12, 1.84 + 0.33 * power, v - 0.44);
      dot.visible = true;
      const gap = 0.4,
        restitution = 0.73;
      const total = p.z - z + (bank ? gap * (1 + 1 / restitution) : 0);
      const bankX = (p.x * gap) / restitution / total;
      dot.position.set((bank ? bankX : 0) + aim, bank ? h + 0.44 : h + 0.15, bank ? z - 0.46 : z);
      // If the sensor stream drops, a cancelled lift must not become a button shot.
      const launch = i.pose ? release : !armedByPhone && (i.release || i.swing > 0.25);
      if (!i.a) armedByPhone = false;
      if (dt && launch) {
        const err = release
          ? (power - target) * 0.38
          : i.swing > 0.25 && !charge
            ? (i.swing - 0.66) * 0.31
            : power - target;
        const time =
          0.86 + distance * 0.061 + (release ? clamp(clock - shot.lift - 0.25, -0.16, 0.12) : 0);
        if (!release) backspin = 7;
        armedByPhone = false;
        shot = undefined;
        vel.set((aim - p.x) / time, (h - p.y) / time + 4.905 * time + err * 2.25, -total / time);
        flight = dt;
        dot.visible = false;
      }
    } else {
      flight += dt;
      player.userData.pose("jump", clamp(0.25 + flight * 1.7, 0, 1));
      player.position.y = 0.035 + 0.21 * Math.max(0, Math.sin(Math.min(Math.PI, flight * 7)));
      const prev = p.y;
      p.addScaledVector(vel, dt);
      p.y -= 4.905 * dt * dt;
      vel.y -= 9.81 * dt;
      orb.rotation.x += dt * backspin;
      if (!bounced && p.z < z - 0.4 && Math.abs(p.x) < 1.16 && p.y > 2.8 && p.y < 4.3) {
        bounced = true;
        p.z = z - 0.4;
        vel.z *= -0.73;
        fx("spark", p.x, p.y + 0.89, p.z, 0.23);
      }
      if (!result && prev >= h && p.y <= h) {
        const r = Math.hypot(p.x, p.z - z);
        if (r < R - 0.098) {
          const bonus = bounced && Math.abs(x) > 2;
          const points = (distance >= 6 ? 3 : 2) + (bonus ? 2 : 0);
          score += points;
          sunk++;
          result = bonus ? "Bank bonus" : bounced ? "Bank" : "Swish";
          note(result + "  +" + points, "bell");
          fx("spark", 0, h + 0.89, z);
          vel.x *= 0.18;
          vel.z *= 0.18;
        } else {
          result = Math.abs(p.x) > 0.24 ? "Wide" : p.z > z ? "Short" : "Long";
          if (Math.abs(r - R) < 0.15) {
            result = "Off the rim";
            vel.y *= -0.44;
            vel.z *= 0.4;
            vel.x += p.x * 4;
          }
          note(result, "miss");
        }
      }
      if (p.y < 0.16) {
        p.y = 0.16;
        vel.y = Math.abs(vel.y) * 0.59;
      }
      if (flight > 2.03) {
        if (index === marks.length - 1) finish(score, sunk + " of 10 baskets");
        else {
          index++;
          setup();
        }
      }
    }
    net.scale.y =
      1 + (result && ["Bank bonus", "Swish", "Bank"].includes(result) ? 0.14 * Math.sin(clock * 27) : 0);
    return {
      score,
      drill,
      stat: "Shot " + (index + 1) + "/10 · " + (bank ? "Bank" : "Direct"),
      meter: 1 - Math.abs(1 - (charge % 2)),
      target,
      hint: flight
        ? result || "In flight"
        : i.pose
          ? shot?.lift
            ? "Snap forward · Release A to cancel"
            : i.a
              ? "Lift the phone"
              : "Slide to center the dot · Hold A"
          : i.a
            ? Math.abs(aim) > 0.12
              ? "Center the dot · Release A at the mark"
              : "Release A at the mark"
            : Math.abs(aim) > 0.12
              ? "Center the dot with ← →"
              : !bank && Math.abs(x) > 2
                ? "Hold A to charge · B for bank bonus"
                : "Hold A to charge",
    };
  };
}

export function tennis({ scene, camera, fx, note, finish }) {
  const floor = pier(scene, 6.8, 7.8);
  const top = 0.8,
    end = 1.48;
  box(floor, material("rubber", 0x126780), 1.8, 0.075, 2.88, 0, top - 0.0375);
  box(floor, navy, 1.77, 0.09, 2.83, 0, 0.686);
  wear(floor, 0, 0.801, 0, 1.78, 2.86, "rubber");
  for (const s of [-1, 1]) {
    box(floor, cream, 0.021, 0.004, 2.88, s * 0.88, 0.803);
    box(floor, cream, 1.8, 0.004, 0.021, 0, 0.803, s * 1.426);
    rod(floor, navy, 0.021, [s * 0.957, 0.72, 0], [s * 0.957, 1.035, 0]);
    box(floor, red, 0.12, 0.055, 0.065, s * 0.914, 0.745);
    for (const d of [-1, 1]) {
      box(floor, navy, 0.076, 0.68, 0.076, s * 0.68, 0.34, d * 1.08);
      rod(floor, navy, 0.026, [s * 0.68, 0.08, d * 1.08], [s * 0.68, 0.66, d * 0.36]);
      ball(floor, navy, 0.068, s * 0.68, 0.06, d * 1.08);
    }
    rod(floor, red, 0.04, [-0.69, 0.25, s * 1.08], [0.69, 0.25, s * 1.08]);
  }
  box(floor, cream, 0.009, 0.004, 2.84, 0, 0.803);
  box(
    floor,
    new T.MeshBasicMaterial({ color: navy, transparent: true, opacity: 0.48 }),
    1.9,
    0.19,
    0.012,
    0,
    0.914,
  );
  for (let j = 0; j <= 4; j++)
    line(floor, cream, [
      [-0.95, 0.835 + j * 0.042, 0],
      [0.95, 0.835 + j * 0.042, 0],
    ]);
  rod(floor, cream, 0.011, [-0.97, 1.01, 0], [0.97, 1.01, 0]);
  const rival = athlete(aqua);
  floor.add(rival);
  rival.rotation.y = Math.PI;
  rival.position.z = -1.91;
  function racket(c) {
    const r = group(floor);
    rod(r, 0xd39259, 0.033, [0, -0.28, 0], [0, 0, 0]);
    ball(r, cream, 0.164).scale.set(0.158, 0.174, 0.025);
    ball(r, c, 0.16, 0, 0, 0.009).scale.set(0.153, 0.168, 0.022);
    r.rotation.z = 0.47;
    return r;
  }
  const bat = racket(red),
    other = racket(navy);
  // Keep the silhouette legible against the opponent, even in deep shadow.
  const orb = group(floor);
  const amber = new T.MeshBasicMaterial({ color: 0xffbe13 });
  ball(orb, amber, 0.066);
  const outline = ball(orb, new T.MeshBasicMaterial({ color: navy, side: T.BackSide }), 0.076);
  outline.castShadow = false;
  const shadow = flat(floor, cream, 0.072, 0.009, 0, 0.815);
  const goal = box(floor, lime, 0.61, 0.006, 0.51, 0, 0.808, -1.05);
  const arrow = label(floor, "▼", 0, 1.24, -1.05, 0.21, "#faffc6");
  box(floor, navy, 1.82, 0.012, 0.154, 0, 0.811, 1.36);
  const zone = box(
    floor,
    new T.MeshBasicMaterial({ color: 0xff6241 }),
    1.82,
    0.01,
    0.103,
    0,
    0.82,
    1.36,
  );
  const landing = group(floor);
  flat(landing, amber, 0.146, 0.021, 0, 0.005, 0);
  flat(landing, new T.MeshBasicMaterial({ color: 0xfff9df }), 0.085, 0.009, 0, 0.005, 0);
  camera.position.set(0.06, 3.02, 3.63);
  camera.lookAt(0, 1.78, 0.05);
  let score = 0,
    rally = 0,
    best = 0,
    clock = 0,
    wait = 0.8,
    t = 0,
    dir = 1,
    duration = 0.98,
    from = 0,
    to = 0.24;
  let x = 0,
    corner = -1,
    selected = -1,
    stroke = 0,
    combo = 0,
    shots = 0;
  let cut = 0,
    pace = 0,
    sweep = 0,
    flightSpin = 0,
    follow = 0,
    lean = 0;
  const bounce = top + 0.066;
  let start = 1.17;
  function serve() {
    duration = Math.max(0.69, 1.05 - 0.031 * rally);
    from = to;
    shots++;
    to = 0.69 * Math.sin(shots * 2.374 + 0.8);
    t = 0;
    dir = 1;
  }
  return (dt, i) => {
    clock += dt;
    const before = x;
    x = i.motion ? i.x * 0.95 : clamp(x + dt * i.x * 2.34, -0.95, 0.95);
    // Lean into each side step without delaying the contact position.
    lean = clamp(lean * Math.exp(-dt * 14) + (x - before) * 1.3, -0.32, 0.32);
    if (i.alt && !i.flickMode) selected *= -1;
    stroke = Math.max(0, stroke - dt);
    follow = Math.max(0, follow - dt);
    if (i.press || i.swing > 0.25) {
      sweep = i.flickMode && i.swing > 0.25 ? Math.sign(i.sweep || 0) : 0;
      if (sweep) selected = sweep;
      pace = sweep ? i.swing : 0;
      cut = sweep ? i.spin : 0;
      stroke = sweep ? 0.21 : 0.245;
    }
    if (wait > 0) wait = Math.max(0, wait - dt);
    else t += dt;
    const u = t / duration,
      fraction = (end + 1.02) / (2 * end);
    const bt = duration * fraction;
    // Adjust launch velocity to land on the chosen spot at the current rally speed.
    // Topspin increases downward acceleration. A cut floats longer.
    // Recompute launch speed so the first bounce still lands on the table.
    const gravity = 9.81 + flightSpin * 2.8;
    const vy = (bounce - start) / bt + 0.5 * gravity * bt;
    const after = t - bt;
    const y =
      after < 0
        ? start + vy * t - 0.5 * gravity * t * t
        : bounce + (gravity * bt - vy) * 0.76 * after - 0.5 * gravity * after * after;
    orb.position.set(from + (to - from) * u, y, dir * end * (2 * u - 1));
    shadow.position.set(orb.position.x, 0.819, orb.position.z);
    shadow.visible = Math.abs(orb.position.z) < 1.41;
    landing.visible = dir > 0 && u < fraction;
    landing.position.set(from + (to - from) * fraction, 0.819, 1.02);
    if (after >= 0 && after < dt && wait === 0) fx("spark", orb.position.x, 1.74, orb.position.z, 0.21);
    const near = dir === 1 && u > 0.775;
    bat.position.set(x, near ? clamp(y, 1, 1.26) : 1.076, end + 0.07 - stroke * 0.48);
    const arc = follow > 0 ? Math.sin((Math.PI * follow) / 0.22) : 0;
    bat.position.x += sweep * arc * 0.26;
    bat.position.y += cut * arc * 0.16;
    bat.rotation.z = -lean - sweep * arc * 0.48;
    bat.rotation.y = selected * 0.29;
    bat.rotation.x = -0.26 + stroke * 2;
    other.position.set(dir > 0 ? from : from + (to - from) * u, 1.17, -end - 0.115);
    rival.position.x = other.position.x - 0.28;
    rival.userData.pose("guard", dir > 0 ? Math.max(0, 1 - u * 4) : u);
    goal.position.x = corner * 0.535;
    arrow.position.x = selected * 0.535;
    zone.material.color.set(near ? lime : 0xff6241);
    if (dir === 1 && u > 0.86 && u < 1.14 && stroke > 0 && Math.abs(orb.position.x - x) < 0.295) {
      start = y;
      from = orb.position.x;
      to = (sweep ? 0.48 + 0.22 * pace : 0.63) * selected;
      flightSpin = cut;
      if (sweep) follow = 0.22;
      const bonus = corner === selected;
      combo = bonus ? Math.min(5, combo + 1) : 0;
      const pts = 10 + combo * 5;
      score += pts;
      rally++;
      best = Math.max(best, rally);
      const style = cut > 0.25 ? "Topspin" : cut < -0.25 ? "Backspin" : "Drive";
      note(
        (sweep ? style + (bonus ? " · Corner" : "") : bonus ? "Corner" : "Return") + "  +" + pts,
        "hit",
      );
      fx("spark", x, y + 0.89, end, 0.42);
      t = 0;
      dir = -1;
      stroke = 0;
      duration = Math.max(0.67, 0.94 - 0.027 * rally + (sweep ? 0.13 - 0.2 * pace - 0.06 * cut : 0));
    } else if (dir === -1 && u >= 1) {
      start = y;
      flightSpin = 0;
      corner *= -1;
      serve();
    } else if (dir === 1 && u > 1.14) {
      note(
        Math.abs(x - to) > 0.295
          ? "Move to the bounce"
          : i.flickMode
            ? "Sweep at the stripe"
            : "Tap A at the stripe",
        "miss",
      );
      rally = combo = 0;
      to = 0;
      start = 1.17;
      serve();
      wait = 0.75;
    }
    if (clock >= 55) finish(score, "Longest rally · " + best);
    return {
      score,
      stat: Math.ceil(55 - clock) + "s · Rally " + rally + " · Streak " + combo,
      hint: i.flickMode
        ? dir === -1
          ? "Release A · Track the next bounce"
          : i.locked
            ? near
              ? "Sweep now"
              : "Paddle locked · Wait for the bounce"
            : "Slide to the bounce · Hold A"
        : near
          ? "Tap A now"
          : selected !== corner
            ? "B to aim at the green corner"
            : "Follow the bounce · Tap A at the stripe",
      meter: dir === 1 ? Math.min(1, u) : 0,
      target: 0.95,
    };
  };
}

export function bowling({ scene, camera, fx, note, finish }) {
  const floor = pier(scene, 5.6, 23.6);
  const lane = group(floor, 0, 0.18);
  box(lane, material("wood", 0xe2ae66), 1.86, 0.18, 21, 0, -0.09);
  wear(lane, 0, 0.002, 0, 1.85, 21);
  for (let i = -6; i <= 6; i++) {
    line(lane, 0xb97945, [
      [i * 0.14, 0.004, -10.45],
      [i * 0.14, 0.004, 10.45],
    ]);
    if (i % 2 === 0) {
      const x = i * 0.124,
        z = 4.6 + Math.abs(i) * 0.128;
      for (const s of [-1, 1]) rod(lane, navy, 0.016, [x, 0.008, z], [x + s * 0.055, 0.008, z + 0.17]);
      flat(lane, navy, 0.023, 0.009, x, 0.012, 7.3);
    }
  }
  box(lane, red, 1.84, 0.01, 0.048, 0, 0.006, 8.15);
  for (const s of [-1, 1]) {
    box(lane, navy, 0.36, 0.071, 21, s * 1.11, -0.144);
    box(lane, red, 0.086, 0.245, 21, s * 1.334, -0.06);
    box(lane, cream, 0.045, 0.012, 21, s * 1.334, 0.068);
    box(lane, navy, 0.22, 1.96, 0.26, s * 1.36, 0.82, -10);
    for (let j = 0; j < 6; j++) box(lane, lime, 0.061, 0.017, 0.49, s * 1.334, 0.072, j * 3.3 - 8.7);
  }
  box(lane, navy, 2.95, 0.44, 0.31, 0, 1.72, -10);
  box(lane, red, 2.95, 0.049, 0.33, 0, 1.48, -10);
  label(lane, "★   PIER  07   ★", 0, 1.73, -9.81, 0.28);
  const geo = new T.LatheGeometry(
    [
      [0.066, 0],
      [0.085, 0.025],
      [0.111, 0.14],
      [0.108, 0.195],
      [0.066, 0.29],
      [0.045, 0.366],
      [0.055, 0.414],
      [0.075, 0.47],
      [0.071, 0.51],
      [0.043, 0.55],
      [0, 0.564],
    ].map((v) => new T.Vector2(...v)),
    16,
  );
  const ivory = new T.MeshStandardMaterial({ color: cream, roughness: 0.28 });
  const pins = [];
  for (let row = 0; row < 4; row++)
    for (let n = 0; n <= row; n++) {
      const body = new T.Mesh(geo, ivory);
      lane.add(body);
      body.castShadow = true;
      flat(body, red, 0.051, 0.013, 0, 0.335);
      flat(body, red, 0.046, 0.012, 0, 0.378);
      const home = new T.Vector3((n - row * 0.5) * 0.398, 0, -8.27 - row * 0.345);
      pins.push({ body, home, pos: body.position, v: new T.Vector3(), fall: 0 });
    }
  const orb = group(lane),
    p = orb.position,
    v = new T.Vector3();
  ball(orb, new T.MeshStandardMaterial({ color: 0x6238dd, roughness: 0.18, metalness: 0.24 }), 0.157);
  for (const [x, y] of [
    [-0.033, 0.056],
    [0.033, 0.056],
    [0, -0.037],
  ])
    ball(orb, 0x150f31, 0.016, x, y, 0.147);
  ring(orb, aqua, 0.158, 0.005).rotation.y = 1.17;
  const guide = group(lane);
  for (let j = 0; j < 9; j++) box(guide, lime, 0.039, 0.018, 0.21, 0, 0.016, 7.86 - j * 0.48);
  const focus = new T.Vector3();
  let score = 0,
    frame = 1,
    attempt = 1,
    remaining = 10,
    x = 0,
    time = 0,
    hook = 0,
    releaseHook = null,
    gutter = false,
    settle = 0,
    total = 0;
  function reset() {
    x = time = hook = settle = 0;
    releaseHook = null;
    gutter = false;
    orb.rotation.set(0, 0, 0);
    for (const pin of pins) {
      pin.body.visible = attempt === 1 || !pin.fall;
      pin.v.set(0, 0, 0);
      pin.pos.copy(pin.home);
      pin.pos.x += [0, 0.19, -0.21, 0.245, -0.27][frame - 1];
      pin.body.rotation.set(0, 0, 0);
      pin.fall = 0;
    }
  }
  reset();
  function collide(a, av, b, bv, range, weight) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      r = Math.hypot(dx, dz);
    if (r >= range || r < 0.0001) return;
    const nx = dx / r,
      nz = dz / r;
    const speed = (av.x - bv.x) * nx + (av.z - bv.z) * nz;
    if (speed <= 0) return;
    const impulse = (1.43 * speed) / (1 + weight);
    bv.x += impulse * nx;
    bv.z += impulse * nz;
    av.x -= impulse * weight * nx;
    av.z -= impulse * weight * nz;
  }
  return (dt, i) => {
    if (!time) {
      x = i.motion ? i.x * 0.83 : clamp(x + i.x * dt * 0.95, -0.83, 0.83);
      p.set(x, 0.16, 8.65);
      guide.position.x = x;
      if (dt && (i.press || i.swing > 0.25)) {
        releaseHook = i.flickMode && i.swing > 0.25 ? i.spin : null;
        v.set(0, 0, -(i.swing > 0.25 ? 6 + i.swing * 3.7 : 7.68));
        time = dt;
      }
    } else {
      time += dt;
      if (!gutter && p.z > -7.75) {
        // Integrate angular rate in seconds. Ignore small tremors and let a
        // centered wrist stop adding curve after a twist.
        if (releaseHook !== null) {
          // Skid through the oiled front of the lane, then grip near the pins.
          // A wrist movement after release cannot steer the ball.
          hook = releaseHook * T.MathUtils.smoothstep(8.65 - p.z, 4, 12);
        } else if (i.motion) {
          const twist = Math.abs(i.spin) < 0.09 ? 0 : i.spin;
          hook += (clamp(i.x * 0.46 + twist, -1, 1) - hook) * (1 - Math.exp(-dt * 8));
        } else hook = clamp(hook + dt * i.x * 1.76, -1, 1);
        v.x += hook * dt * 1.85;
        v.z += 0.46 * dt;
      }
      p.addScaledVector(v, dt);
      orb.rotation.x += (dt * v.z) / 0.157;
      orb.rotation.z -= (dt * v.x) / 0.157;
      if (Math.abs(p.x) > 0.949 && p.z > -8) {
        if (!gutter) note("Gutter ball", "miss");
        gutter = true;
        p.x = Math.sign(p.x) * 1.11;
        p.y = 0.05;
        v.x = 0;
      }
      if (p.z < -10.45) p.y -= dt * 4;
      for (const [j, pin] of pins.entries()) {
        if (!pin.body.visible) continue;
        if (!gutter && p.y > 0) collide(p, v, pin.pos, pin.v, 0.27, 0.236);
        for (let k = 0; k < j; k++) {
          const other = pins[k];
          if (other.body.visible)
            collide(
              pin.pos,
              pin.v,
              other.pos,
              other.v,
              0.222 + 0.027 * Math.max(pin.fall, other.fall),
              1,
            );
        }
        if (pin.v.lengthSq() > 0.3 || pin.fall) {
          if (!pin.fall) {
            fx("spark", pin.pos.x, 1.27, pin.pos.z, 0.35);
            pin.body.rotation.order = "YXZ";
            pin.body.rotation.y = Math.atan2(pin.v.x, pin.v.z);
          }
          pin.fall = Math.min(1, pin.fall + dt * 4.6);
          pin.body.rotation.x = pin.fall * 1.57;
          pin.pos.addScaledVector(pin.v, dt);
          pin.v.multiplyScalar(Math.exp(-4.75 * dt));
          pin.pos.y = 0.106 * pin.fall;
          if (Math.abs(pin.pos.x) > 1.3 || pin.pos.z < -10.44) pin.body.visible = false;
        }
      }
      if (!settle && (p.z < -10.65 || time > 3.42)) {
        settle = time;
      }
      if (settle > 0 && time - settle > 0.91) {
        const down = pins.filter((pin) => pin.fall).length;
        remaining -= down;
        total += down;
        const bonus = remaining ? 0 : attempt === 1 ? 50 : 20;
        score += down * 10 + bonus;
        note(
          bonus === 50
            ? "Strike! +150"
            : bonus
              ? "Spare! +" + (down * 10 + bonus)
              : down
                ? down + " down · +" + down * 10
                : "No pins",
          bonus ? "bell" : down ? "hit" : "miss",
        );
        if (!remaining || attempt === 2) {
          if (frame === 5) finish(score, total + " pins in 5 frames");
          else frame++;
          attempt = 1;
          remaining = 10;
        } else attempt++;
        reset();
      }
    }
    guide.visible = !time;
    const follow = clamp(p.z, -6.55, 8.65);
    camera.position.set(p.x * 0.32, 2.55, follow + 2.43);
    focus.set(0, 1.26, follow - 3.27);
    camera.lookAt(focus);
    return {
      score,
      stat: "Frame " + frame + "/5 · Roll " + attempt + " · " + remaining + " up",
      hint: !time
        ? i.locked
          ? "Line locked · Dip then flick up"
          : i.flickMode
            ? "Slide to line up · Hold A"
            : "← → Line up · Tap A to bowl"
        : gutter
          ? "Gutter"
          : p.z > -7.75
            ? releaseHook !== null
              ? releaseHook < 0
                ? "Hook left"
                : releaseHook > 0
                  ? "Hook right"
                  : "Straight roll"
              : "Steer or twist to hook · Countersteer to level"
            : "Pinfall",
      meter: time ? 0.5 + 0.5 * hook : 0.5 + x * 0.5,
      target: 0.5,
    };
  };
}
