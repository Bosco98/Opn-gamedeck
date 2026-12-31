import { athlete } from "./hoop.js";
import { arena } from "./arena.js";
import { match, peak, clamp, sign, hoop } from "./street.js";
import * as T from "three";
const numbers = [7, 13, 21, 4, 18, 30],
  colors = ["#2beaff", "#ff5477"],
  dark = ["#085294", "#a4144d"];
export function court(options) {
  const { scene, camera, players, hud } = options;
  const {
    follow,
    puddles,
    scuffs,
    piece,
    group,
    neon,
    shadow,
    lit,
    mapped,
    paint,
    orb,
    chalk,
  } = arena(scene);
  const roster = numbers.map((num, i) => {
    const team = +(i >= 3),
      slot = i % 3;
    const body = group(scene);
    const jersey = colors[team];
    const ring = piece(
      scene,
      neon[team],
      0,
      0.035,
      0,
      1,
      1,
      1,
      new T.RingGeometry(0.65, 0.75, 40),
    );
    ring.rotation.x = -Math.PI / 2;
    const label = mapped(
      paint(128, 128, (c) => {
        c.fillStyle = jersey;
        c.fillRect(0, 0, 128, 128);
        c.fillStyle = "#121838";
        c.textAlign = "center";
        c.font = "900 96px sans-serif";
        c.fillText(num, 64, 100);
      }),
    );
    return {
      body,
      animate: athlete(body, i, jersey, dark[team], label),
      ring,
      shade: shadow(0.57),
      slot,
      team,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      phase: 0,
      reach: 0,
      spin: 0,
      cool: 0,
    };
  });
  const ball = group(scene);
  piece(ball, "#ff790a", 0, 0, 0, 0.54, 0.54, 0.54, orb);
  const seam = new T.TorusGeometry(0.268, 0.012, 5, 28);
  for (let i = 0; i < 3; i++) {
    const line = piece(ball, "#2b1211", 0, 0, 0, 1, 1, 1, seam);
    if (i === 1) line.rotation.y = Math.PI / 2;
    if (i === 2) line.rotation.x = Math.PI / 2;
  }
  for (const parent of [...roster.map((p) => p.body), ball])
    parent.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
  const ballShade = shadow(0.29);
  const meter = group(scene);
  piece(meter, lit("#13152f"), 0, 0, 0, 2, 0.26, 0.05);
  const green = piece(meter, lit("#74ff94"), 0, 0, 0.04, 1, 0.24, 0.06);
  const tick = piece(meter, chalk, 0, 0, 0.095, 0.065, 0.39, 0.05);
  const landing = piece(
    scene,
    lit("#ffdc60"),
    0,
    0.045,
    0,
    1,
    1,
    1,
    new T.RingGeometry(0.48, 0.54, 36),
  );
  landing.rotation.x = -Math.PI / 2;
  const s = match({ ...options, roster });
  let focus = -1,
    depth = 0;
  function pose(p, dt) {
    const owner = p === s.owner,
      running = Math.min(1, Math.hypot(p.vx, p.vz) / 4);
    const shooting = !!((owner && s.hold) || p.follow);
    const target = owner ? hoop(p.team) : s.ball;
    const facing =
      running > 0.2 && !shooting && !p.block
        ? Math.atan2(p.vx, p.vz)
        : Math.atan2(target.x - p.x, target.z - p.z);
    const delta = facing - p.yaw;
    p.yaw += p.spin
      ? (dt * Math.PI * 2) / 0.36
      : Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 18));
    p.body.rotation.y = p.yaw;
    p.phase += dt * 12 * running;
    const lift = p.dunk ? 1.24 : 0.58;
    const jump = p.block
      ? 0.84 * Math.sin((Math.PI * p.block) / 0.56)
      : p.hop
        ? 0.69 * Math.sin((Math.PI * p.hop) / 0.45)
        : p.follow
          ? lift * Math.sin(((Math.PI / 2) * p.follow) / 0.42)
          : shooting
            ? lift * clamp((s.hold - 0.3) / 0.28, 0, 1)
            : 0;
    p.body.position.set(p.x, jump, p.z);
    p.shade.position.set(p.x, 0.016, p.z);
    p.ring.position.set(p.x, 0.045, p.z);
    p.ring.visible = s.control[p.team] === p && p.team < players;
    const local = p.animate(
      p,
      running,
      jump,
      owner && !s.flight,
      shooting,
      p.follow ? Math.min(1, (0.42 - p.follow) * 7) : 0,
      p.team !== s.owner.team,
      s.time,
    );
    if (owner && !s.flight) {
      ball.position
        .copy(local)
        .applyQuaternion(p.body.quaternion)
        .add(p.body.position);
      Object.assign(s.ball, {
        x: ball.position.x,
        y: ball.position.y,
        z: ball.position.z,
      });
    }
  }
  const step = (dt) => {
    s.tick(dt);
    roster.forEach((p) => pose(p, dt));
    ball.position.copy(s.ball);
    ball.rotation.z -= dt * (s.flight ? 10 : 4) * sign(s.owner.team);
    ballShade.position.set(s.ball.x, 0.03, s.ball.z);
    landing.visible = s.flight?.kind === "loose";
    if (landing.visible)
      landing.position.set(s.flight.target.x, 0.045, s.flight.target.z);
    puddles.update(dt, roster);
    scuffs(dt, roster);
    meter.visible = !!s.hold;
    meter.position.set(s.owner.x, 2.93 + s.owner.body.position.y, s.owner.z);
    green.scale.x = s.window * 4;
    green.position.x = peak * 2 - 1;
    tick.position.x = 2 * Math.min(1, s.hold) - 1;
    const aim = clamp(s.ball.x * 0.77 + sign(s.owner.team) * 1.42, -5.55, 5.55);
    focus += (aim - focus) * (1 - Math.exp(-dt * 6));
    depth += (s.ball.z * 0.48 - depth) * (1 - Math.exp(-dt * 5));
    const zoom = Math.max(1, 1.53 / camera.aspect);
    camera.fov = 48;
    camera.position.set(focus * 0.89, 7.25 * zoom, 13.1 * zoom + depth);
    camera.lookAt(focus, 1.12, depth);
    camera.updateProjectionMatrix();
    meter.quaternion.copy(camera.quaternion);
    follow(camera);
    hud(
      "VOLT   " + s.score[0],
      (s.ttl > 0 ? s.message : s.owner.team ? "◀ BLAZE" : "VOLT ▶") +
        "    /    " +
        Math.ceil(s.clock) +
        "s",
      s.score[1] + "   BLAZE",
    );
  };
  step.cancelGather = s.cancelGather;
  return step;
}
