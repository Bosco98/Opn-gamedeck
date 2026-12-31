import * as T from "three";
import { rider } from "./sunsetRider.js";
import { sunsetWorld } from "./sunsetWorld.js";
import {
  cy,
  width,
  length,
  skater,
  ride,
  rival,
  obstacles,
  route,
  outcome,
} from "./sunsetRide.js";

export function sunset({
  scene,
  camera,
  inputs,
  players,
  end,
  fx,
  roadSound,
  bar,
  entry,
}) {
  const mode = entry.mode,
    sky = mode === "sky";
  camera.far = 600;
  const race = mode === "rain",
    bounty = mode === "bounty",
    solo = players === 1 && !race;
  const { cx, slope, bend } = route(mode);
  const origin =
    (Math.max(...Array.from({ length: 141 }, (_, i) => cx(i * 10))) +
      Math.min(...Array.from({ length: 141 }, (_, i) => cx(i * 10)))) /
    2;
  const mapX = (s) => 32 + (cx(s) - origin) * 0.87;
  const update = sunsetWorld(scene, {
    cx,
    cy,
    length,
    width,
    sky,
    wet: mode === "rain",
  });
  const key = scene.children.find((o) => o.isDirectionalLight);
  const ambient = scene.children.find((o) => o.isHemisphereLight);
  ambient.intensity = race ? 1.48 : 1.8;
  key.intensity = race ? 2.88 : 2.6;
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    near: 1,
    far: 72,
    top: 13,
    bottom: -13,
    right: 13,
    left: -13,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.012;
  key.shadow.bias = -0.00022;
  key.shadow.radius = 2;
  scene.add(key.target);
  function sunlight(s) {
    key.target.position.set(cx(s + 6), cy(s + 6), -s - 6);
    key.position.copy(key.target.position).add(new T.Vector3(19, 23, 10));
  }
  sunlight(0);
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let j = 0; j < 4096; j++) {
    const radius2 =
      (((j % 64) - 31.5) ** 2 + (Math.floor(j / 64) - 31.5) ** 2) / 1024;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - radius2) ** 2], 4 * j);
  }
  const contact = new T.DataTexture(pixels, 64, 64);
  contact.magFilter = T.LinearFilter;
  contact.needsUpdate = true;
  const riders = (solo ? [0] : [0, 1]).map((i) => {
    const model = rider(i);
    const shade = new T.Mesh(
      new T.CircleGeometry(1, 28),
      new T.MeshBasicMaterial({
        color: 0x191934,
        map: contact,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    shade.scale.set(0.38, 0.84, 1);
    scene.add(model.root, shade);
    const trail = new T.InstancedMesh(
      new T.BoxGeometry(0.024, 0.021, mode === "rain" ? 0.046 : 0.27),
      new T.MeshBasicMaterial({
        color: mode === "rain" ? 0xbffaff : 0xffd997,
        transparent: true,
        opacity: 0.68,
      }),
      36,
    );
    trail.frustumCulled = false;
    trail.count = 0;
    scene.add(trail);
    return {
      ...skater(i, mode),
      ...model,
      shade,
      trail,
      marks: [],
      bank: 0,
      camX: i ? -1.35 : 1.35,
      camV: 7,
      camH: 0,
      queue: {},
    };
  });
  if (players === 1 && race) riders[1].s = 5;
  const cube = new T.BoxGeometry();
  function block(g, color, x, y, z, w, h, d, angle = 0) {
    const m = new T.Mesh(cube, new T.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.z = angle;
    g.add(m);
  }
  const stars = [];
  const starShape = new T.Shape();
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5,
      r = j % 2 ? 0.22 : 0.5;
    starShape[j ? "lineTo" : "moveTo"](r * Math.sin(a), r * Math.cos(a));
  }
  starShape.closePath();
  const starMesh = new T.ExtrudeGeometry(starShape, {
    depth: 0.12,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 1,
  });
  function star(g, x, y) {
    const m = new T.Mesh(
      starMesh,
      new T.MeshStandardMaterial({
        color: 0xffd929,
        emissive: 0xfe8507,
        emissiveIntensity: 0.54,
      }),
    );
    m.position.set(x, y, 0);
    stars.push(m);
    g.add(m);
  }
  for (const gate of obstacles) {
    const g = new T.Group();
    g.position.set(cx(gate.s) + gate.x, cy(gate.s), -gate.s);
    if (sky) {
      const ring = new T.Mesh(
        new T.TorusGeometry(1.8, 0.128, 10, 48),
        new T.MeshBasicMaterial({ color: 0xffc800 }),
      );
      ring.position.y = 3.5;
      g.add(ring);
      const edge = new T.Mesh(
        new T.TorusGeometry(1.98, 0.04, 6, 48),
        new T.MeshBasicMaterial({ color: 0xffffff }),
      );
      edge.position.y = 3.5;
      g.add(edge);
      for (let j = 0; j < 6; j++)
        block(
          g,
          0x50ffeb,
          cx(gate.s - j * 3) - cx(gate.s),
          cy(gate.s - j * 3) - cy(gate.s) + 0.055,
          j * 3,
          0.32,
          0.04,
          1.3,
        );
      scene.add(g);
      continue;
    }
    if (bounty) {
      star(g, -2 * gate.x, 1.04);
      for (const dx of [-0.91, 0, 0.91]) star(g, dx, 1.52 + (dx ? 0 : 0.42));
    }
    block(g, 0x252033, 0, 0.34, 0, 2.9, 0.38, 0.18);
    for (let x = -1.2; x <= 1.2; x += 0.45)
      block(g, 0xffbb25, x, 0.34, 0.1, 0.25, 0.405, 0.04, -0.47);
    for (const x of [-1.25, 1.25]) {
      block(g, 0xff5622, x, 0.27, 0, 0.13, 0.54, 0.18);
      block(g, 0x222334, x, 0.08, 0, 0.25, 0.14, 0.48);
    }
    scene.add(g);
  }
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 4; j++) {
      const x = (i - 9.5) * 0.55,
        s = length + j * 0.55;
      block(
        scene,
        (i + j) % 2 ? 0x181c36 : 0xfffaf1,
        cx(s) + x,
        cy(s) + 0.025,
        -s,
        0.55,
        0.024,
        0.55,
      );
    }
  bar.replaceChildren();
  const panels = riders.slice(0, players).map((_, i) => {
    const panel = document.createElement("div");
    panel.className = "run";
    panel.innerHTML =
      '<div class="clock"></div><div class="gap"></div><div class="progress"></div><div class="speed"><strong></strong> km/h</div><div class="call"></div>';
    const map = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    map.setAttribute("viewBox", "0 0 64 238");
    map.setAttribute("class", "rideMap");

    const path = Array.from(
      { length: 141 },
      (_, j) => mapX(j * 10) + "," + (228 - j * 1.55),
    ).join(" ");
    map.innerHTML =
      '<polyline points="' +
      path +
      '" stroke="#181939" stroke-width="7" fill="none"/><polyline points="' +
      path +
      '" stroke="white" stroke-width="3" fill="none"/><circle r="5" fill="#75f8ee" stroke="#121339" stroke-width="2"/><circle r="6" fill="#ff7148" stroke="white" stroke-width="2"/>';
    if (solo) map.children[2].style.display = "none";
    panel.append(map);
    const meter = document.createElement("div");
    meter.className = "energy";
    meter.innerHTML = "<i></i>";
    meter.hidden = !sky;
    panel.append(meter);
    bar.append(panel);
    return panel.children;
  });
  let t = 0,
    carry = 0;
  function position(p) {
    p.root.position.set(cx(p.s) + p.x, cy(p.s) + p.h + 0.014, -p.s);
    // Face the actual travel vector except when the tail breaks loose.
    const forward =
      Math.sqrt(Math.max(0, p.v ** 2 - p.vx ** 2)) / Math.hypot(1, slope(p.s));
    const yaw =
      p === riders[1] && players === 1
        ? Math.atan(slope(p.s)) + 0.15 * p.turn
        : Math.atan2(slope(p.s) * forward + p.vx, Math.max(1, forward));
    p.root.rotation.set(
      Math.atan((cy(p.s + 1) - cy(p.s - 1)) * 0.5 * Math.cos(yaw)),
      -yaw - (0.52 * p.slide + 0.08 * p.slip) * p.turn,
      0,
      "YXZ",
    );
    p.pose(p, t);
    const tmp = new T.Matrix4();
    p.trail.count = p.marks.length;
    p.marks.forEach(([x, y, z, at], j) => {
      const age = t - at;
      p.trail.setMatrixAt(
        j,
        tmp
          .makeScale(1 - age * 3, 1 - age * 3, 1 - age * 3)
          .setPosition(x, y + age * age * 3, z),
      );
    });
    p.trail.instanceMatrix.needsUpdate = true;
    p.shade.position.set(cx(p.s) + p.x, cy(p.s) + 0.025, -p.s);
    p.shade.rotation.x =
      -Math.PI / 2 + Math.atan((cy(p.s + 1) - cy(p.s - 1)) * 0.5);
    p.shade.material.opacity = 0.59 / (1 + p.h * 6);
  }
  function view(i) {
    const p = riders[i],
      s = p.s,
      d = 3.32 + p.camV * 0.022 + p.wing * 1.25,
      look = 5.6 + p.camV * 0.14;
    update(t, s, riders);
    sunlight(s);
    for (const q of riders)
      q.root.visible = q.shade.visible = q === p || q.s > s - 1.2;
    camera.position.set(
      cx(s - d) + p.camX * 0.91,
      cy(s - d) + 1.54 + p.camH,
      -s + d,
    );
    camera.lookAt(
      cx(s + look) + p.camX * 0.72,
      cy(s + look) + 0.93 + p.camH,
      -s - look,
    );
    camera.rotateZ(p.bank);
    camera.fov = 55 + p.camV * 0.35 + (players === 2 ? 6 : 0);
    camera.updateProjectionMatrix();
  }
  function step(dt) {
    for (let i = 0; i < players; i++)
      Object.assign(riders[i].queue, inputs[i].press);
    carry += dt;
    while (carry >= 1 / 60) {
      carry -= 1 / 60;
      t += 1 / 60;
      for (let i = 0; i < players; i++) {
        const p = riders[i];
        ride(p, { ...inputs[i], press: p.queue }, 1 / 60, t, fx, roadSound);
        p.queue = {};
        p.camH = (p.camH || 0) * 0.8 + 0.2 * p.h * (sky ? 0.83 : 0.32);
        p.camX += (p.x - p.camX) * 0.24;
        p.camV += (p.v - p.camV) * 0.07;
        p.bank += (-p.turn * (0.093 + 0.09 * p.slide) - p.bank) * 0.105;
        p.marks = p.marks.filter((m) => t - m[3] < 0.29);
        if ((p.slide > 0.36 || p.scrape) && !p.h && !p.fall)
          for (const side of [-1, 1])
            p.marks.push([
              cx(p.s) + p.x + side * (0.1 + 0.24 * Math.sin(t * 37) ** 2),
              cy(p.s) + 0.065,
              -p.s + 0.22,
              t,
            ]);
      }
      if (players === 1 && race) rival(riders[1], t);
    }
    for (const star of stars) star.rotation.y = 0.58 * Math.sin(t * 3);
    riders.forEach(position);
    panels.forEach(([clock, gap, progress, speed, call], i) => {
      const p = riders[i],
        other = riders[1 - i] ?? p,
        lead = Math.round(p.s - other.s);
      clock.textContent =
        (players === 2 ? "P" + (i + 1) + "   " : "") +
        Math.floor((p.finish || t) / 60) +
        ":" +
        ((p.finish || t) % 60).toFixed(1).padStart(4, "0");
      gap.textContent =
        players === 2 && other.finish && !p.finish
          ? Math.max(0, Math.ceil(other.finish + 12 - t)) + " s to finish"
          : sky
            ? p.rings + " / 5 rings  ·  " + Math.ceil(p.meter) + "%"
            : bounty
              ? p.stars + " / 12 stars"
              : mode === "coast"
                ? Math.max(0, 60 - t).toFixed(1) + " s left"
                : !lead
                  ? "Side by side"
                  : (players === 1 ? "Mika  " : "P" + (2 - i) + "  ") +
                    Math.abs(lead) +
                    " m " +
                    (lead >= 0 ? "behind" : "ahead");
      panels[i][6].firstChild.style.width = p.meter + "%";
      progress.textContent = !sky && !bounty ? p.score + " pts" : "";
      speed.firstChild.textContent = Math.round(p.v * 3.6);
      const map = panels[i][5];
      [other, p].forEach((q, j) => {
        map.children[2 + j].setAttribute("cx", mapX(q.s));
        map.children[2 + j].setAttribute("cy", 228 - q.s * 0.155);
      });
      const hurdle = obstacles.find((o) => o.s > p.s);
      const near =
        hurdle && hurdle.s - p.s < p.v * 1.6 && Math.abs(p.x - hurdle.x) < 2;
      const key = (a, b) => (i ? b : a);
      const coach =
        t < 2.6
          ? players === 1
            ? "← → Steer   ·   ↑ or A Push"
            : "Push  ·  " + key("J", "1") + " / A"
          : p.s < 90 && Math.abs(bend(p.s + 14)) > 0.007
            ? "Slide  ·  " + key("Space", "3") + " / X"
            : "";
      call.textContent = p.finish
        ? "Finish"
        : p.fall
          ? p.message
          : p.scrape
            ? "Scrape"
            : Math.abs(p.x) > 4.45
              ? "Edge!"
              : p.charge > 0.26
                ? "Release slide"
                : p.ttl > 0
                  ? p.message
                  : p.slide > 0.5
                    ? "Slide"
                    : p.wing > 0.1
                      ? "Glide"
                      : p.h
                        ? p.flip
                          ? "Kickflip"
                          : "Ollie"
                        : near
                          ? (sky ? "Hold " : "Jump  ·  ") +
                            key("K", "2") +
                            " / B"
                          : coach;
    });
    view(0);
    const result = outcome(mode, riders, players, t);
    if (result) {
      if (mode === "coast") {
        const best = Math.min(...riders.map((p) => p.finish ?? Infinity));
        try {
          const key = "sunset:coast:v1";
          const old = Number(localStorage.getItem(key)) || Infinity;
          if (best < old) {
            localStorage.setItem(key, String(best));
            result[1] += " · New best";
          } else if (Number.isFinite(old))
            result[1] += " · Best " + old.toFixed(2) + " s";
        } catch {}
      }
      end(...result);
    }
  }
  step.view = view;
  step.riders = riders;
  step.preview = (_, now) => {
    const p = riders[0];
    if (riders[1]) riders[1].root.visible = riders[1].shade.visible = false;
    p.pose(p, now);
    update(now, 0);
    sunlight(0);
    camera.position.set(-1.5 + Math.cos(now * 0.32) * 0.17, 1.05, 2.19);
    camera.lookAt(1.39, 0.98, -2.35);
    camera.fov = 46;
    camera.updateProjectionMatrix();
  };
  return step;
}
