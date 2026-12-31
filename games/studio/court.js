import { cadence } from "./stride.js";
import { broadcast } from "./broadcast.js";
import { director } from "./director.js";
import { athlete } from "./hoop.js";
import { arena } from "./arena.js";
import { match, clamp, sign, hoop } from "./street.js";
import * as T from "three";
import { colors, dark, ink } from "./palette.js";
const numbers = [7, 13, 21, 4, 18, 30];
export function court(options) {
  const { scene, camera, players, hud } = options;
  const {
    follow,
    nets,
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
      new T.RingGeometry(team ? 0.74 : 0.61, team ? 0.87 : 0.71, team ? 4 : 40),
    );
    ring.rotation.x = -Math.PI / 2;
    const edge = piece(
      ring,
      lit(ink),
      0,
      0,
      -0.006,
      1,
      1,
      1,
      new T.RingGeometry(team ? 0.69 : 0.57, team ? 0.92 : 0.75, team ? 4 : 40),
    );
    piece(
      ring,
      lit("#fff5d2"),
      0,
      0,
      0.003,
      1,
      1,
      1,
      new T.RingGeometry(team ? 0.71 : 0.58, team ? 0.75 : 0.62, team ? 4 : 40),
    );
    const arrow = piece(
      ring,
      neon[team],
      team ? -0.98 : 0.88,
      0,
      0,
      1,
      1,
      1,
      new T.CircleGeometry(0.125, 3),
    );
    arrow.rotation.z = team ? Math.PI : 0;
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
      identity: i,
      edge,
      body,
      animate: athlete(body, i, jersey, dark[team], label),
      ring,
      shade: shadow(0.66),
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
  piece(ball, "#ff790a", 0, 0, 0, 0.402, 0.402, 0.402, orb);
  piece(
    ball,
    new T.MeshBasicMaterial({ color: 0x241328, side: T.BackSide }),
    0,
    0,
    0,
    0.444,
    0.444,
    0.444,
    orb,
  );
  const seam = new T.TorusGeometry(0.2, 0.009, 5, 28);
  for (let i = 0; i < 3; i++) {
    const line = piece(ball, "#2b1211", 0, 0, 0, 1, 1, 1, seam);
    if (i === 1) line.rotation.y = Math.PI / 2;
    if (i === 2) line.rotation.x = Math.PI / 2;
  }
  // Curved leather panel seams sit just above the sphere.
  for (const side of [-1, 1]) {
    const path = [];
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24,
        x = side * (0.44 + 0.28 * Math.cos(2 * a)),
        r = Math.sqrt(1 - x * x);
      path.push(
        new T.Vector3(x, r * Math.cos(a), r * Math.sin(a)).multiplyScalar(
          0.201,
        ),
      );
    }
    const seamCurve = new T.CatmullRomCurve3(path, true);
    piece(
      ball,
      "#401922",
      0,
      0,
      0,
      1,
      1,
      1,
      new T.TubeGeometry(seamCurve, 48, 0.006, 4, true),
    );
  }
  for (const parent of [...roster.map((p) => p.body), ball])
    parent.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
  const ballShade = shadow(0.29);
  const film = director(camera, players),
    draw = broadcast(camera, players);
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
  for (const [t, id] of (options.starters || [0, 3]).entries()) {
    const lead = t * 3;
    [roster[lead], roster[id]] = [roster[id], roster[lead]];
  }
  const s = match({ ...options, roster, tipOff: true });
  function pose(p, dt) {
    const owner = p === s.owner,
      speed = Math.hypot(p.vx, p.vz),
      running = Math.min(1, speed / 4);
    const shooting = !!((owner && s.hold) || p.follow);
    const target = owner && !s.tip ? hoop(p.team) : s.ball;
    p.gatherTime = owner ? s.hold : 0;
    p.marking =
      !owner &&
      p.team !== s.owner.team &&
      Math.hypot(s.ball.x - p.x, s.ball.z - p.z) < 2.25 &&
      !s.flight;
    p.guardBlend = T.MathUtils.damp(
      p.guardBlend ?? 0,
      Number(p.marking),
      14,
      dt,
    );
    const facing =
      running > 0.2 && !shooting && !p.block && !p.marking
        ? Math.atan2(p.vx, p.vz)
        : Math.atan2(target.x - p.x, target.z - p.z);
    const delta = facing - p.yaw;
    p.yaw +=
      p.spin && p.move === "spin"
        ? (dt * Math.PI * 2) / 0.36
        : Math.atan2(Math.sin(delta), Math.cos(delta)) *
          (1 - Math.exp(-dt * 18));
    p.body.rotation.y = p.yaw;
    p.phase += dt * cadence(speed);
    const lift = p.dunk ? 1.19 : p.layup ? 0.88 : 0.68;
    const jump = p.block
      ? 0.84 * Math.sin((Math.PI * p.block) / 0.56)
      : p.hop
        ? 0.69 * Math.sin((Math.PI * p.hop) / 0.45)
        : p.follow
          ? lift * Math.sin(((Math.PI / 2) * p.follow) / 0.42)
          : shooting
            ? lift *
              Math.sin((Math.PI / 2) * clamp((s.hold - 0.275) / 0.305, 0, 1))
            : 0;
    p.body.position.set(p.x, jump, p.z);
    p.shade.position.set(p.x, 0.016, p.z);
    p.ring.position.set(p.x, 0.045, p.z);
    const active = s.control[p.team] === p;
    p.ring.scale.setScalar(active ? 1.12 : 0.84);
    for (const o of p.ring.children) o.visible = o === p.edge || active;
    const local = p.animate(
      p,
      running,
      jump,
      owner && !s.flight && !s.tip,
      shooting,
      p.follow ? Math.min(1, (0.42 - p.follow) * 7) : 0,
      p.team !== s.owner.team,
      s.time,
    );
    if (owner && !s.flight && !s.tip) {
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
    for (const [i, net] of (nets || []).entries()) {
      const u = s.flight?.kind === "net" && s.owner.team !== i ? s.flight.t : 0;
      const tension = Math.sin(Math.PI * u) * Math.exp(-1.8 * u);
      net.scale.y = 1 + tension * 0.86;
      net.position.y = 2.68 - 0.27 * (net.scale.y - 1);
      net.rotation.z = tension * sign(i) * 0.29;
    }
    landing.visible = s.flight?.kind === "loose";
    if (landing.visible)
      landing.position.set(s.flight.target.x, 0.045, s.flight.target.z);
    puddles.update(dt, roster);
    scuffs(dt, roster);
    film(s, dt);
    draw(s, dt);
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
  step.portrait = (index, time) => {
    const p = roster.find((q) => q.identity === index);
    for (const q of roster) {
      q.body.visible = q.shade.visible = q === p;
      q.ring.visible = false;
    }
    landing.visible = false;
    p.body.position.set(0, 0, 0);
    p.body.rotation.y = -0.46 + 0.1 * Math.sin(time);
    p.shade.position.set(0, 0.015, 0);
    const socket = p.animate(
      {
        ...p,
        vx: 0,
        vz: 0,
        guardBlend: 0,
        spin: 0,
        reach: 0,
        block: 0,
        dunk: false,
        layup: false,
      },
      0,
      0,
      true,
      false,
      0,
      false,
      time,
    );
    ball.position.copy(socket).applyQuaternion(p.body.quaternion);
    ballShade.position.set(ball.position.x, 0.03, ball.position.z);
    camera.fov = 37;
    const portrait = camera.aspect <= 1.2;
    const d = portrait ? Math.max(5, 2.25 / camera.aspect) : 4.8;
    camera.position.set(-0.5, 1.56, d);
    if (portrait) camera.lookAt(0, 0.46, 0);
    else camera.lookAt(-0.151 * d * camera.aspect, 1.23, 0);
    camera.updateProjectionMatrix();
    follow(camera);
  };
  step.cancelGather = s.cancelGather;
  return step;
}
