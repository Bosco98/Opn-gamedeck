import {
  cutField,
  collect,
  settle,
  fruitModel,
  raceGates,
  ghostTrack,
  recordKey,
} from "./orchardModes.js";
import {
  routes,
  drivers,
  calendar,
  order,
  paintwork,
  ribbon,
  grade,
  gates,
  tokens,
  sectors,
  guard,
} from "./festival.js";
import { driveKart, position } from "./orchard.js";
import { water } from "./water.js";
import { wear } from "./wear.js";
import { dust } from "./dust.js";
import { buildModel } from "./models.js";
import { sunlight } from "./dusk.js";
import { roadMaterial, propMaterial } from "./materials.js";
import { scenery } from "./scenery.js";
import * as T from "three";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tau = Math.PI * 2;
const paint = [
  "#ff5835",
  "#35ddf6",
  "#ffaa21",
  "#ad7aff",
  "#31d899",
  "#fb659c",
];
const dark = 0x1e2236,
  white = 0xfff9dc;
const themes = {
  rally: [0x47485e, 0x95c65c, 0xffbd2d],
  timber: [0xb96a43, 0x818c43, 0xffc03b],
  terrace: [0x9f8797, 0x5da3be, 0xff4398],
  pass: [0x87776c, 0x56877e, 0xffcb45],
};
export function course({
  game,
  scene,
  camera,
  players,
  inputs,
  hud,
  end,
  fx,
  entry = calendar(),
}) {
  const kart = game === "rally",
    skate = game === "terrace",
    wall = game === "pass",
    bike = game === "timber";
  const [asphalt, grass, gold] = themes[game];
  const width = kart ? 7 : wall ? 3.7 : 5,
    length = kart ? 792 : skate ? 920 : wall ? 1380 : 1200;
  const { circuit, laps } = entry;
  const mode = kart ? (entry.mode ?? "classic") : "classic";
  const heist = mode === "heist",
    ghost = mode === "ghost",
    knockout = mode === "knockout";
  const isolated = heist || ghost;
  const lineup = order(entry);
  const finish = kart ? length * laps : length;
  const cx = (s) =>
    kart
      ? ribbon(circuit, s)
      : Math.sin(s * 0.043) * (wall ? 9 : 6) + Math.sin(s * 0.017) * 12;
  const cy = (s) =>
    kart
      ? grade(circuit, s)
      : Math.sin(s * 0.037) * 1.6 -
        s * (bike ? 0.19 : wall ? 0.1 : skate ? 0.025 : 0);
  const yaw = (s) => -Math.atan((cx(s + 1) - cx(s - 1)) / 2);
  const pitch = (s) => Math.atan((cy(s + 1) - cy(s - 1)) / 2);
  let seed = 1277;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const follow = sunlight(scene, game, circuit);
  const box = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    ring = new T.TorusGeometry(0.42, 0.08, 6, 18);
  const mats = new Map(),
    batches = new Map();
  function mesh(group, g, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (!mats.has(c))
      mats.set(c, new T.MeshLambertMaterial({ color: c, flatShading: true }));
    const m = new T.Mesh(g, mats.get(c));
    m.castShadow = true;
    m.receiveShadow = true;
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.set(rx, ry, rz);
    if (group) group.add(m);
    else {
      const key = g.id + "-" + c + "-" + Math.floor(-z / 180);
      if (!batches.has(key)) batches.set(key, []);
      m.updateMatrix();
      batches.get(key).push(m);
    }
    return m;
  }
  function band(l, r, y, color, drop = 0) {
    const pts = [],
      uv = [],
      ix = [];
    for (let s = -30; s <= finish + 200; s += 1) {
      const i = pts.length / 3;
      uv.push(l, s, r, s);
      pts.push(cx(s) + l, cy(s) + y, -s, cx(s) + r, cy(s) + y - drop, -s);
      if (i) ix.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    const mat =
      color === asphalt ? roadMaterial(game, color) : propMaterial(game, color);
    mat.side = T.DoubleSide;
    const strip = new T.Mesh(g, mat);
    strip.receiveShadow = true;
    scene.add(strip);
  }
  band(-width, width, 0, asphalt);
  for (const sign of [-1, 1]) {
    const a = sign * width;
    band(a, a + sign * 0.26, 0.015, bike ? 0x966441 : wall ? 0xe4c797 : white);
    if (!kart && (!skate || sign < 0))
      band(
        a + sign * 0.25,
        a + sign * (wall ? 0.3 : 50),
        -0.06,
        grass,
        wall ? 16 : skate ? 3 : -2,
      );
    if (kart || skate) band(a * 0.75, a * 0.75 + 0.08, 0.02, white);
  }
  const route = { scene, game, cx, cy, width, finish };
  const puddles = water(route),
    tracks = wear(route),
    plumes = dust(route);
  const items = [];
  const cullScenery = scenery({
    scene,
    game,
    cx,
    cy,
    pitch,
    yaw,
    finish,
    width,
    rand,
    propMaterial,
    circuit,
  });
  const token = kart ? tokens() : null;
  const fruit = heist ? fruitModel() : null;
  function add(kind, s, x) {
    const g = new T.Group();
    scene.add(g);
    g.position.set(cx(s) + x, cy(s), -s);
    const item = { kind, s, x, g };
    items.push(item);
    if (kind === "fruit" || kind === "gold") {
      fruit(g, kind === "gold");
      return;
    }
    if (kind === "pod") {
      token(g);
      g.position.y += 1.2;
      return;
    }
    if (kind === "gate") {
      for (const sign of [-1, 1])
        mesh(g, box, gold, sign * 1.56, 1.82, 0, 0.24, 3.8, 0.24);
      mesh(g, box, gold, 0, 3.72, 0, 3.4, 0.28, 0.28);
      mesh(g, box, dark, 0, 3.72, 0.16, 1.8, 0.58, 0.12);
      for (const f of [-1, 1]) {
        mesh(
          g,
          box,
          white,
          f * 0.19,
          3.72,
          0.24,
          0.48,
          0.13,
          0.08,
          0,
          0,
          0.5 * f,
        );
        for (let j = 0; j < 4; j++)
          mesh(g, box, dark, f * 1.56, 0.4 + j * 0.85, 0, 0.26, 0.36, 0.26);
      }
    } else if (kind === "rail") {
      for (let j = 1; j < 5; j++)
        mesh(
          g,
          box,
          gold,
          cx(s - j) - cx(s),
          cy(s - j) - cy(s) + 0.06,
          j,
          0.55,
          0.05,
          0.35,
          pitch(s - j),
          yaw(s - j),
        );
      for (let j = 0; j < 12; j++) {
        const p = s + j;
        mesh(
          g,
          box,
          gold,
          cx(p) - cx(s),
          cy(p) - cy(s) + 0.72,
          -j,
          0.22,
          0.19,
          1.24,
          pitch(p),
          yaw(p),
        );
        if (j % 3 === 0)
          mesh(
            g,
            box,
            dark,
            cx(p) - cx(s),
            cy(p) - cy(s) + 0.35,
            -j,
            0.13,
            0.7,
            0.13,
          );
      }
    } else if (kind === "pad") {
      g.rotation.set(pitch(s), yaw(s), 0, "YXZ");
      mesh(g, box, 0x06395a, 0, 0.06, 0, 3.7, 0.1, 4);
      for (const f of [-1, 1])
        for (let j = -1; j <= 1; j++)
          mesh(
            g,
            box,
            0x21ffed,
            0.78 * f,
            0.13,
            j,
            1.9,
            0.04,
            0.4,
            0,
            -f * 0.48,
          );
    } else if (kind === "ramp") {
      if (kart) {
        g.rotation.y = yaw(s);
        mesh(g, box, 0x331f59, 0, 0.53, 1.55, 3.65, 0.22, 4.6, 0.26);
        for (const f of [-1, 1]) {
          mesh(g, box, 0xff3c59, f * 1.72, 0.67, 1.55, 0.24, 0.15, 4.6, 0.26);
          for (let j = 0; j < 3; j++)
            mesh(
              g,
              box,
              0xffea47,
              f * 0.7,
              1.09 - j * 0.33,
              0.4 + j * 1.25,
              1.72,
              0.12,
              0.49,
              0.26,
              -f * 0.5,
            );
        }
        return;
      }
      mesh(g, box, 0xc38146, 0, 0.39, 1, 3.2, 0.25, 3.3, 0.35);
      for (const f of [-1, 1])
        mesh(
          g,
          box,
          0xffea62,
          0.64 * f,
          0.63,
          1,
          1.42,
          0.1,
          0.42,
          0.34,
          -f * 0.45,
        );
      mesh(g, box, white, 0, 0.94, -0.45, 3.2, 0.16, 0.19);
    } else if (kind === "log") {
      mesh(g, tube, 0x813d29, 0, 0.32, 0, 0.67, 4, 0.67, 0, 0, Math.PI / 2);
      for (const f of [-1, 1]) {
        mesh(g, box, 0xff4b28, f * 1.93, 0.77, 0, 0.16, 1.52, 0.18);
        mesh(g, box, white, f * 1.76, 1.4, 0, 0.47, 0.23, 0.13);
      }
    } else {
      mesh(g, box, 0x00ebe7, 0, 1, 0, 1.08, 1.08, 1.08, 0.5, 0.6, 0.48);
      mesh(g, ring, white, 0, 1, 0, 1.9, 1.9, 1.9);
    }
  }
  for (
    let s = kart ? 93 : 30, j = 0;
    s < finish - 12;
    s += kart ? 44 : skate ? 30 : bike ? 39 : 36, j++
  ) {
    const lane = ((j % 3) - 1) * (wall ? 1.9 : 2.6);
    if (kart) {
      if (j % 3 === 0) {
        if (!isolated) for (const dx of [-3.7, 0, 3.7]) add("pod", s, dx);
        else if (ghost) add("pad", s, j % 2 ? 3 : -3);
      } else add(j % 3 === 1 ? "pad" : "ramp", s, j % 2 ? 2.4 : -2.4);
    }
    if (skate) add(j % 2 ? "ramp" : "rail", s, lane);
    if (bike) add(j % 3 === 2 ? "log" : "ramp", s, lane);
    if (wall) add(j % 4 === 3 ? "log" : "gate", s, lane);
  }
  if (heist)
    for (let s = 46, j = 0; s < finish - 34; s += 44, j++) {
      add("fruit", s, 1.45 * Math.sin(j * 1.3));
      add("gold", s, Math.floor(j / 3) % 2 ? 4.82 : -4.82);
    }
  if (knockout) raceGates({ finish, cx, cy, mesh, box });
  const zone = kart
    ? sectors({ scene, finish, cx, cy, circuit, mesh, box })
    : null;
  if (kart) gates({ scene, cx, cy, length, finish, mesh, box });
  else
    for (const s of [finish]) {
      for (const sign of [-1, 1])
        mesh(
          null,
          box,
          dark,
          cx(s) + sign * width,
          cy(s) + 3,
          -s,
          0.35,
          6,
          0.35,
        );
      for (let j = 0; j < width * 2; j++)
        for (let k = 0; k < 2; k++)
          mesh(
            null,
            box,
            (j + k) % 2 ? dark : white,
            cx(s) - width + j + 0.5,
            cy(s) + 5 + k,
            -s,
            1,
            1,
            0.3,
          );
    }
  for (const batch of batches.values()) {
    const m = new T.InstancedMesh(
      batch[0].geometry,
      batch[0].material,
      batch.length,
    );
    batch.forEach((o, i) => m.setMatrixAt(i, o.matrix));
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
  batches.clear();
  const all = [];
  for (
    let i = 0;
    i < (isolated ? players : kart ? 8 : bike ? 3 : players);
    i++
  ) {
    all.push({
      ...buildModel({
        index: i,
        driverId: lineup[i],
        kartId: i < players ? entry.kart : i % 3,
        game,
        scene,
        color: kart
          ? paintwork[lineup[i]]
          : i === 0
            ? wall
              ? "#22dfcf"
              : skate
                ? "#f7477a"
                : bike
                  ? "#ff6e12"
                  : paint[0]
            : wall
              ? "#ff7134"
              : paint[i],
      }),
      driverId: lineup[i],
      kartId: i < players ? entry.kart : i % 3,
      reserve: [],
      name: drivers[lineup[i]],
      kick: 0,
      turn: 0,
      draft: 0,
      immunity: 0,
      s: kart ? Math.floor(i / 2) * 3.6 : -Math.floor(i / 2) * 3,
      x: isolated
        ? 0
        : (i % 2 ? 1 : -1) * (kart ? 1.65 : players === 1 && i === 0 ? 0 : 1.3),
      v: 0,
      h: 0,
      vy: 0,
      boost: 0,
      spin: 0,
      charge: 0,
      points: 0,
      haul: 0,
      streak: 0,
      pending: 0,
      combo: 0,
      chain: 0,
      grind: 0,
      stun: 0,
      gadget: "",
      msg: "",
      ttl: 0,
    });
  }
  if (kart) for (const p of all) p.shield = guard(p.rig);
  for (const p of all)
    p.rig.traverse((m) => {
      if (m.isMesh && !m.material.isShaderMaterial) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
  const ghosts = ghost
    ? all.map((p, i) => ghostTrack(scene, p, recordKey(entry, i)))
    : [];
  let closing = false,
    time = 0,
    remaining = wall ? 48 : skate ? 75 : 120;
  function tell(p, msg, tone) {
    p.msg = msg;
    p.ttl = 1.4;
    if (all.indexOf(p) < players) fx(tone, 0.14);
  }
  function update(p, i, dt, first) {
    if (kart && (p.finished || p.out)) return;
    if (heist && first && inputs[i].press.x && p.haul) {
      const amount = settle(p, true);
      tell(p, "Banked +" + amount, 930);
    }
    const human = i < players,
      pad = inputs[i],
      old = p.s;
    const bend = (yaw(p.s + 6) - yaw(p.s)) / 6;
    const steer = human
      ? pad.x
      : clamp(
          ((i % 2 ? 1 : -1) *
            width *
            (0.45 + Math.sin(i * 3 + p.s * 0.037) * 0.22) -
            p.x) *
            0.95,
          -1,
          1,
        );
    const gas = !human || pad.a || pad.y < -0.35,
      brake = human && !skate && (pad.yBtn || pad.y > 0.6);
    p.ttl -= dt;
    p.boost -= dt;
    p.stun -= dt;
    if (kart) zone(p, time);
    const drift =
      kart &&
      driveKart(
        p,
        isolated ? [] : all,
        human ? pad : null,
        steer,
        brake,
        dt,
        tell,
        first,
      );
    const tuck = wall && human && pad.xBtn;
    // Tyre scrub costs speed in tight bends. Counter-steer or drift into
    // the corner to carry momentum instead of riding the outside barrier.
    const scrub = kart
      ? clamp((Math.abs(bend) * p.v - 0.26) * 0.28, 0, 0.23) *
        clamp(1 + Math.sign(bend) * p.turn * 1.7, 0, 1.15) *
        (drift ? 0.37 : 1)
      : 0;
    const cap =
      (kart ? [55, 53, 58][p.kartId] : skate ? 16 : bike ? 25 : 23) *
        (human ? 1 : bike ? 0.96 + i * 0.027 : 0.86 + i * 0.011) *
        (1 - scrub) +
      (p.boost > 0 ? (kart ? 14 : 10) : 0) +
      (p.slick ? 9 : 0) +
      (tuck ? 8 : 0) +
      p.draft * 4.8;
    const target =
      p.stun > 0
        ? kart
          ? 16
          : 7
        : brake
          ? kart
            ? 0
            : 5
          : gas
            ? cap
            : skate
              ? 7
              : kart
                ? 0
                : 12;
    p.v +=
      (target - p.v) *
      (1 -
        Math.exp(
          -dt *
            (brake
              ? 3
              : gas
                ? kart
                  ? [1.93, 1.7, 1.36][p.kartId]
                  : 1.3
                : 0.79),
        ));
    const force =
      bend *
      p.v *
      p.v *
      // Ease into the opening bend so both seats can learn to bank on the first pickup.
      (heist ? clamp((p.s - 40) / 50, 0.2, 1) : 1) *
      (kart ? (p.slick ? 0.158 : 0.151) : wall ? 0.134 : 0.085);
    p.x +=
      dt *
      ((kart ? p.turn * Math.min(1, p.v / 6) : steer) *
        (tuck ? 4.8 : kart ? (p.kartId === 1 ? 14 : 12) : 7) *
        (drift ? 1.1 : 1) +
        force);
    const edge = width - (kart ? 0.91 : 0.42);
    if (Math.abs(p.x) > edge) {
      if (kart) {
        if (heist && p.haul) tell(p, "Spilled " + settle(p, false), 110);
        p.charge = 0;
        p.turn *= Math.exp(-dt * 12);
      }
      p.x = clamp(p.x, -edge, edge);
      p.v *= Math.exp(-dt * (kart ? 1.25 : 1.6));
      p.combo = 0;
      p.pending = 0;
    }
    p.s += dt * p.v;
    if (kart && old < finish && p.s >= finish)
      p.finished = time - (p.s - finish) / p.v;
    const jump = () => {
      p.vy = 7.6;
      p.h = 0.06;
    };
    if (!closing && !kart && human && pad.press.b && p.h === 0) {
      jump();
      fx(270);
    }
    let riding = false;
    for (const item of items) {
      const { kind, s, x } = item;
      if (s < old - 13 || s > p.s + 10) continue;
      const dx = Math.abs(x - p.x);
      if (
        !closing &&
        kind === "rail" &&
        p.s >= s &&
        p.s <= s + 12 &&
        human &&
        pad.yBtn &&
        dx < 0.85 &&
        (p.h > 0.38 || p.grind) &&
        p.h < 1.6
      ) {
        p.x = x;
        p.h = 0.77;
        p.vy = 0;
        p.grind += dt;
        riding = true;
        p.pending += dt * 195;
        p.chain = 2.2;
        p.msg = "Grinding";
        p.ttl = 0.3;
      }
      if (
        kind === "log" &&
        bike &&
        !human &&
        dx < 2.3 &&
        s > old &&
        s - p.s < 9 &&
        !p.h &&
        (i + Math.floor(s / 39)) % 4 !== 0
      ) {
        p.h = 0.06;
        p.vy = 7.6;
      }
      if (old >= s || p.s < s) continue;
      if (
        heist &&
        Math.abs(p.x) < edge &&
        (kind === "fruit" || kind === "gold") &&
        dx < (kind === "gold" ? 1.22 : 1.65) &&
        p.h < 1.8
      ) {
        collect(p, kind === "gold" ? 30 : 10);
        tell(p, p.streak + "× · " + p.haul + " carried", 450 + p.streak * 85);
      }
      if (kind === "pad" && dx < 1.9 && !p.h) {
        p.boost = Math.max(p.boost, 1.15);
        tell(p, "Launch strip", 800);
      }
      if (kind === "pod" && dx < 1.75 && p.h < 1.5) {
        const pickup = ["Turbo", "Vault", "Shield", "Pulse"][
          (Math.floor(s / 132) + i) % 4
        ];
        if (!p.gadget) p.gadget = pickup;
        else if (p.reserve.length < 2) p.reserve.push(pickup);
        else {
          p.boost = Math.max(1, p.boost);
          tell(p, "Overflow boost", 915);
          continue;
        }
        tell(p, pickup + " ready", 870);
      }
      if (kind === "gate" && dx < 1.6) {
        p.points++;
        remaining += 1.5;
        tell(p, "Gate +1.5 s", 810);
      }
      if (!closing && kind === "ramp" && dx < 1.9 && p.h < 0.44) {
        jump();
        p.vy += 2.4;
        tell(p, "Big air", 455);
      }
      if (kind === "log" && dx < 2.28 && p.h < 0.68) {
        p.v *= 0.43;
        p.stun = 0.55;
        tell(p, "Clipped beam", 109);
      }
    }
    if (!riding && p.grind) {
      p.grind = 0;
      p.combo++;
      jump();
      tell(p, "Rail exit", 720);
    }
    if (
      (skate || bike) &&
      p.h > 0 &&
      !p.spin &&
      human &&
      !closing &&
      pad.press.x
    ) {
      p.spin = 0.001;
      fx(510);
    }
    if (p.spin) p.spin = Math.min(tau, p.spin + dt * 10.2);
    if (!riding && p.h > 0) {
      p.vy -= dt * 16;
      p.h = Math.max(0, p.h + p.vy * dt);
      if (kart && !p.h) {
        p.boost = Math.max(p.boost, 1);
        tell(p, "Landing boost", 765);
      }
      if (!p.h && p.spin) {
        if (p.spin >= tau) {
          p.boost = 1.4;
          p.combo++;
          p.pending += 150 * p.combo;
          p.chain = 2.45;
          tell(p, (skate ? "Flip" : "Rotation") + " ×" + p.combo, 950);
        } else {
          p.v *= 0.55;
          p.combo = 0;
          p.pending = 0;
          tell(p, "Late landing", 120);
        }
        p.spin = 0;
      }
    }
    p.chain -= dt;
    if (p.chain < 0 && !p.h) {
      if (skate && p.pending > 0) {
        tell(p, "Banked +" + Math.floor(p.pending), 720);
        p.points += Math.floor(p.pending);
      }
      p.pending = 0;
      p.combo = 0;
    }
    if ((kart && !isolated) || bike) {
      for (const q of all.slice(0, i)) {
        const gap = p.x - q.x,
          space = kart ? 1.88 : 1.06;
        if (
          (!kart || (!q.out && !q.finished && Math.abs(p.h - q.h) < 1.1)) &&
          Math.abs(p.s - q.s) < 1.94 &&
          Math.abs(gap) < space
        ) {
          const nudge =
            (gap < 0 ? -1 : 1) *
            Math.min(dt * 5, (space - Math.abs(gap)) * 0.5);
          p.x = clamp(p.x + nudge, -edge, edge);
          q.x = clamp(q.x - nudge, -edge, edge);
        }
      }
    }
    if (kart) {
      p.kick +=
        ((p.boost > 0 || p.slick ? 1 : 0) - p.kick) * (1 - Math.exp(-dt * 6));
      p.shield.visible = p.immunity > 3 || (p.immunity > 0 && p.ward > 0);
      p.ward = Math.max(0, (p.ward || 0) - dt);
    }
    p.root.visible = true;
    p.root.position.set(cx(p.s) + p.x, cy(p.s) + 0.04, -p.s);
    p.root.rotation.set(
      pitch(p.s),
      yaw(p.s) - (kart ? p.turn : steer) * (drift ? 0.45 : 0.12),
      0,
      "YXZ",
    );
    p.rig.position.y = p.h;
    p.rig.rotation.set(
      tuck ? -0.12 : 0,
      bike ? p.spin : 0,
      (skate ? p.spin : 0) - steer * (kart ? 0.035 : 0.19),
    );
    p.pose(p, dt, gas, kart ? p.turn : steer, tuck);
    p.jets.forEach(
      (m) =>
        (m.visible = !p.finished && (p.boost > 0 || drift || p.draft > 0.6)),
    );
  }
  function view(i) {
    const p = all[i].out ? step.race.leader : all[i],
      s = p.s,
      d = (kart ? 6.9 : 5.6) + (players === 2 ? 1.1 : 0);
    const dir = yaw(s + 1);
    cullScenery(s);
    ghosts.forEach((g, j) => g.show(time, i === j && time > 0, cx, cy, pitch));
    for (const other of all)
      other.root.visible =
        other === p ||
        (!isolated && !other.out && !other.finished && other.s >= s - 1.2);
    for (const item of items) {
      item.g.visible = item.s > s - (kart ? 1 : 24) && item.s < s + 140;
      if (
        heist &&
        item.g.visible &&
        (item.kind === "fruit" || item.kind === "gold")
      ) {
        item.g.position.y = cy(item.s) + 0.14 * Math.sin(time * 5 + item.s);
        item.g.rotation.y = 0.35 * Math.sin(time * 3 + item.s);
        if (item.s <= s) item.g.visible = false;
      }
      if (item.g.visible && item.kind === "pod") {
        item.g.position.y =
          cy(item.s) + 1.5 + 0.15 * Math.sin(time * 4 + item.x);
        item.g.children[0].rotation.y = time * 2;
        item.g.children[1].rotation.z = time * 1.8;
      }
    }
    camera.position.set(
      cx(s) + p.x * (kart ? 0.87 : 0.77) + Math.sin(dir) * d,
      cy(s) + (kart ? 3.85 : 3.87) + (players === 2 ? 1.1 : 0) + p.h * 0.48,
      -s + Math.cos(dir) * d,
    );
    camera.lookAt(
      cx(s + 6) + p.x * (kart ? 0.7 : 0.64),
      cy(s + 6) + (kart ? 0.48 : 1.14) + p.h * 0.36,
      -s - 6,
    );
    camera.fov = kart
      ? 54 + p.v * 0.175 + p.kick * 4.5
      : (skate ? 56 : 59) + p.v * 0.34;
    camera.updateProjectionMatrix();
    follow(camera, cx(s + 10), cy(s + 10), -s - 10);
  }
  function step(dt) {
    if (kart && step.race.countdown > 0) {
      const prev = step.race.countdown;
      step.race.countdown = Math.max(0, prev - dt);
      if (Math.ceil(prev) !== Math.ceil(step.race.countdown))
        fx(step.race.countdown ? 385 : 810, 0.14);
      if (step.race.countdown) dt = 0;
      else dt = Math.max(0, dt - prev);
    }
    remaining -= dt;
    const slices = kart ? Math.max(1, Math.ceil(dt * 60)) : 1;
    for (let slice = 0; slice < slices; slice++) {
      time += dt / slices;
      all.forEach((p, i) => update(p, i, dt / slices, slice === 0));
      if (knockout) cutField(step.race, tell);
      for (const g of ghosts) g.tick(time);
    }
    puddles.update(dt, all);
    tracks(dt, all);
    plumes(dt, all, puddles.wetAt);
    if (kart) step.race.elapsed = time;
    const rank = (p) => position(p, all);
    const stats = (p) =>
      [
        players === 2
          ? "P" +
            (all.indexOf(p) + 1) +
            (kart ? " L" + Math.min(laps, Math.floor(p.s / length) + 1) : "")
          : "",
        skate
          ? Math.floor(p.points) + " pts"
          : wall
            ? p.points + " gates"
            : "#" + rank(p) + " / " + all.length,
        Math.round(p.v * 3.6) + " km/h",
        p.charge > 0
          ? "Drift " + Math.floor(p.charge * 50) + "%"
          : p.spin >= tau
            ? "Ready to land"
            : skate && p.pending > 0
              ? "+" + Math.floor(p.pending) + " chain"
              : p.ttl > 0
                ? p.msg
                : p.gadget,
      ]
        .filter(Boolean)
        .join("  ·  ");
    const lead = all[0];
    const center =
      wall || skate
        ? (wall && players === 2 ? "Team " : "") +
          Math.max(0, Math.ceil(remaining)) +
          " s"
        : kart
          ? "Lap " +
            Math.min(laps, Math.floor(lead.s / length) + 1) +
            " / " +
            laps
          : Math.ceil(finish - lead.s) + " m";
    hud(
      stats(lead),
      center,
      players === 2 ? stats(all[1]) : Math.round((100 * lead.s) / finish) + "%",
    );
    view(0);
    if (knockout && all.slice(0, players).every((p) => p.out)) {
      end(
        "Knocked out",
        all
          .slice(0, players)
          .map((p) => p.name + " · #" + p.out + " of 8")
          .join(" / "),
      );
      return;
    }
    // Give skaters already in the air one landing to finish the line.
    if (skate && (remaining <= 0 || all.some((p) => p.s >= finish))) {
      closing = true;
      if (all.some((p) => p.h > 0)) return;
    }
    // Keep a chasing player in control for the run to the line.

    if (kart && !knockout && all.some((q) => q.finished) && remaining > 0) {
      const first = Math.min(...all.map((q) => q.finished ?? Infinity));
      if (isolated && players === 2)
        step.race.grace = Math.ceil(12 - time + first);
      if (
        time - first < (isolated ? 12 : 9) &&
        all.slice(0, players).some((q) => !q.finished)
      )
        return;
    }
    if (all.some((p) => p.s >= finish) || remaining <= 0) {
      if (skate)
        for (const p of all) {
          if (!p.h) p.points += Math.floor(p.pending);
          p.pending = 0;
        }
      if (heist) {
        const target = 160 * laps;
        const score =
          players === 1
            ? lead.points >= target
              ? "Heist won"
              : "Target missed"
            : all[0].points === all[1].points
              ? "Draw"
              : all[0].points > all[1].points
                ? "Player 1 wins"
                : "Player 2 wins";
        end(
          score,
          all
            .map(
              (p) =>
                p.name +
                " · " +
                p.points +
                " banked" +
                (p.haul ? " · " + p.haul + " left behind" : ""),
            )
            .join(" / ") + (players === 1 ? " · Goal " + target : ""),
        );
        return;
      }
      if (ghost) {
        const winner = all
          .slice()
          .sort(
            (a, b) => (a.finished ?? Infinity) - (b.finished ?? Infinity),
          )[0];
        const outcome = !winner.finished
          ? "Time up"
          : players === 2 && all[0].finished === all[1].finished
            ? "Draw"
            : players === 2
              ? "Player " + (all.indexOf(winner) + 1) + " wins"
              : lead.record
                ? "New best"
                : "Run complete";
        end(
          outcome,
          all
            .map(
              (p) =>
                p.name +
                " · " +
                (p.finished
                  ? p.finished.toFixed(3) +
                    " s" +
                    (p.best
                      ? " · " +
                        (p.finished - p.best >= 0 ? "+" : "") +
                        (p.finished - p.best).toFixed(3) +
                        " s"
                      : "")
                  : "DNF"),
            )
            .join(" / "),
        );
        return;
      }
      const metric = (p) =>
        skate ? p.points : p.finished ? finish + time - p.finished : p.s;
      const best = [...all].sort((a, b) => metric(b) - metric(a))[0];
      const win =
        wall && remaining <= 0
          ? "Time up"
          : players === 2
            ? skate && all[0].points === all[1].points
              ? "Draw"
              : "Player " + (all.indexOf(best) + 1) + " wins"
            : skate
              ? lead.points >= 3000
                ? "Goal reached"
                : "Session over"
              : wall
                ? remaining > 0
                  ? "Clear sky"
                  : "Time up"
                : best === lead
                  ? "Victory"
                  : "Finish";
      end(
        all.indexOf(best) >= players ? "Rival wins" : win,
        stats(lead) +
          "  ·  " +
          (lead.finished ?? time).toFixed(1) +
          " seconds" +
          (players === 2 ? "   /   " + stats(all[1]) : ""),
      );
    }
  }
  if (kart) {
    step.race = {
      all,
      length,
      finish,
      cx,
      circuit,
      laps,
      elapsed: 0,
      countdown: 2.4,
      mode,
      players,
      names: lineup.map((i) => drivers[i]),
    };
    step.preview = (i, t) => {
      const p = all[i];
      for (const q of all) q.root.visible = q === p;
      const x = cx(p.s) + p.x,
        y = cy(p.s);
      const angle = 0.63 + 0.28 * Math.sin(t * 0.52);
      const d = camera.aspect < 1.3 ? 7.6 : 5.45;
      camera.fov = 40;
      camera.position.set(
        x + Math.sin(angle) * d,
        y + 2.05,
        -p.s - Math.cos(angle) * d,
      );
      camera.lookAt(
        x + Math.cos(angle) * d * 0.16 * camera.aspect,
        y + 1.07,
        -p.s + Math.sin(angle) * d * 0.16 * camera.aspect,
      );
      camera.updateProjectionMatrix();
      follow(camera, x, y, -p.s);
    };
  }
  step.view = view;
  return step;
}
