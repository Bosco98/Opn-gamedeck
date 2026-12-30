import { marketLight } from "./glow-pass.js";
import { knockout, advanceKO, stop } from "./knockout.js";
import { ink, impactCut, thump } from "./ink.js";
import * as T from "three";
import { connect } from "../runtime.js";
import { scene, market, glow, groundHit, advanceMarket } from "./arena.js";
import { fighter } from "./fighter.js";
import { player, press, bot, step } from "./combat.js";

const renderer = new T.WebGLRenderer({ antialias: true });
const litScene = marketLight(renderer);
document.body.append(renderer.domElement);
const camera = new T.PerspectiveCamera(38, 1, 0.1, 80);
let quality = 1.5;
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(quality, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
}
resize();
addEventListener("resize", resize);
market();
const poses = [fighter(0), fighter(1)];
const main = document.querySelector("main");
const hud = [...document.querySelectorAll("section")];
const timer = document.querySelector("strong");
const names = ["", ""];
const cpuFirst = () => !names[0] && !!names[1];
const keys = [{}, {}];
let players = [player(0), player(1)],
  remaining = 60,
  live = false,
  freeze = 0,
  t = 0,
  cpu = bot();
let sound,
  ko = null;
const drawInk = ink();
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let wins = [0, 0],
  breakTime = 0;
function resetRound() {
  players = players.map((p, i) => ({ ...player(i), score: p.score }));
  remaining = 60;
  ko = null;
  burst = shake = 0;
  freeze = 0;
  cpu = bot();
  main.hidden = true;
  document.body.classList.add("playing");
}
function start() {
  if (live) return;
  sound ??= new AudioContext();
  sound.resume().catch(() => {});
  players = [player(0), player(1)];
  wins = [0, 0];
  live = true;
  resetRound();
}
document.querySelector("button").onclick = start;
function finish() {
  const [a, b] = players;
  if (a.hp !== b.hp) wins[a.hp > b.hp ? 0 : 1]++;
  live = Math.max(...wins) < 2;
  breakTime = live ? 1.65 : 0;
  main.querySelector("button").hidden = live;
  const result = a.hp === b.hp ? "Draw" : a.hp > b.hp ? "Mei wins" : "Kai wins";
  main.querySelector("h1").textContent = result + (live ? "" : " the match");
  main.querySelector("p").textContent =
    (live ? "Next round" : remaining > 0 ? "Knockout" : "Time up") +
    "  /  Mei " +
    a.score +
    "  ·  Kai " +
    b.score;
  main.querySelector("button").textContent = "Rematch  /  Enter or A";
  main.hidden = false;
  document.body.classList.remove("playing");
}
const map = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowUp: "up",
  KeyJ: "a",
  KeyK: "b",
  KeyL: "x",
  KeyI: "y",
};
function input(slot, key, down) {
  if (down && !live && key === "a") {
    start();
    return;
  }
  keys[slot][key] = down;
  if (down && live) press(players[slot], key);
}
function keyboard(event) {
  const { code, type } = event;
  if (event.repeat) return;
  if (code === "Space" || code === "Enter") {
    event.preventDefault();
    if (type === "keydown") start();
  }
  if (map[code]) {
    event.preventDefault();
    input(0, map[code], type === "keydown");
    keys[0].move = Number(!!keys[0].right) - Number(!!keys[0].left);
  }
}
addEventListener("keydown", keyboard);
addEventListener("keyup", keyboard);
addEventListener("blur", () => {
  keys[0] = {};
});
const padFeedback = connect({
  profile: "classic",
  maxPlayers: 2,
  onJoin: (slot, name) => {
    names[slot] = name || "P" + (slot + 1);
  },
  onLeave: (slot) => {
    names[slot] = "";
    keys[slot] = {};
  },
  onInput(slot, event, data) {
    if (event === "move") Object.assign(keys[slot], { move: data.x, down: data.y > 0, up: data.y < 0 });
    if (event === "buttonDown" || event === "buttonUp") input(slot, data.button, event === "buttonDown");
    if (event === "start") start();
  },
});

const hitLight = new T.PointLight(0xff9933, 0, 4);
scene.add(hitLight);
const flash = glow(0, 0, 0, 0xff9922, 2, 2, 1);
// Tapered spark strokes fan out from the point of contact.
const sparks = Array.from({ length: 55 }, (_, j) => {
  const geometry = new T.ConeGeometry(j % 4 === 0 ? 0.016 : 0.007, 0.46, 4);
  geometry.rotateZ(-Math.PI / 2);
  const o = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: j % 4 ? 0xff8224 : 0xffed93,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(o);
  return o;
});

// Each strand has a different curve and taper. The sweep follows the attacking foot.
function sweep() {
  const ribbon = new T.BufferGeometry(),
    coords = [],
    indices = [],
    colors = [];
  for (let strand = 0; strand < 22; strand++) {
    const lift = 0.34 + 0.019 * strand;
    const start = 0.066 * (strand % 7) - 0.97;
    const width = strand === 11 ? 0.085 : strand % 3 === 0 ? 0.009 : 0.004;
    const intensity = strand === 11 ? 0.13 : strand % 4 === 0 ? 0.99 : 0.52;
    for (let j = 0; j <= 52; j++) {
      const u = j / 52;
      const x = start + (1 - start) * u;
      const y = 0.875 - (1 - u) ** 2 * lift + 1.08 * Math.sin(u * Math.PI) * lift;
      const a = coords.length / 3;
      for (const edge of [-1, 1]) {
        coords.push(x, y + edge * width * Math.sin(u * Math.PI), 0.015 * strand);
        const amount = intensity * Math.sqrt(u);
        colors.push(amount, amount * (0.25 + 0.45 * u), amount * 0.06);
      }
      if (j) indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
    }
  }
  ribbon.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  ribbon.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  ribbon.setIndex(indices);
  const arc = new T.Mesh(
    ribbon,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(arc);
  return arc;
}
const arcs = players.map(sweep);
let impactActor = -1,
  burst = 0,
  shake = 0;
function impact(rival, blocked, special, kick) {
  const defender = players.indexOf(rival);
  impactActor = 1 - defender;
  const kind = players[impactActor].attack?.kind;
  const heavy = kind === "uppercut" || kind === "hook";
  if (kind === "sweep" && !blocked) groundHit(rival.x + rival.face * 0.46, 0.83);
  padFeedback.vibrate(defender, blocked ? 14 : special ? [48, 32, 67] : heavy || kick ? 45 : 27);
  padFeedback.vibrate(1 - defender, blocked ? 8 : 16);
  freeze = blocked ? 0.03 : special ? 0.14 : heavy ? 0.112 : kick ? 0.095 : 0.047;
  burst = blocked ? 0.21 : heavy ? 0.38 : kick ? 0.33 : rival.reaction === "jab" ? 0.215 : 0.265;
  shake = blocked ? 0.025 : special ? 0.2 : heavy ? 0.138 : kick ? 0.105 : 0.055;
  flash.position.set(rival.x + rival.face * 0.037, rival.y + 2.16, 0.38);
  flash.material.color.set(blocked ? 0x3efaff : 0xff9222);
  for (const [index, o] of sparks.entries()) {
    o.position.copy(flash.position);
    o.rotation.z =
      index % 3 === 0
        ? Math.random() * 6.28
        : (rival.face > 0 ? Math.PI : 0) +
          (Math.random() - 0.5) * 1.84 -
          rival.face * (kind === "uppercut" ? 1.13 : kick ? 0.42 : 0.09);
    o.userData.speed = (special ? 14 : 9) * Math.random() + 1;
  }
  if (sound?.state === "running") {
    const osc = sound.createOscillator(),
      gain = sound.createGain(),
      now = sound.currentTime;
    osc.type = blocked ? "triangle" : "sawtooth";
    osc.frequency.setValueAtTime(blocked ? 720 : heavy ? 92 : kick ? 119 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.105);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(sound.destination);
    osc.start();
    osc.stop(now + 0.15);
  }
}
function update(dt) {
  if (!live) return;
  if (breakTime > 0) {
    breakTime -= dt;
    if (breakTime <= 0) resetRound();
    return;
  }
  if (ko) {
    const done = advanceKO(ko, players, dt, (x, i) => {
      groundHit(x, 1);
      thump(sound, true);
      shake = 0.19;
      padFeedback.vibrate(i, 68);
    });
    freeze = Math.max(0, stop - ko.age);
    poses.forEach((rig, i) => rig.advance(players[i], dt));
    if (done) {
      ko = null;
      finish();
    }
    return;
  }
  if (freeze > 0) {
    freeze -= dt;
    return;
  }
  remaining = Math.max(0, remaining - dt);
  const [a, b] = players;
  step(players, [cpuFirst() ? cpu(a, b, dt) : keys[0], names[1] ? keys[1] : cpu(b, a, dt)], dt, impact);
  poses.forEach((rig, i) => rig.advance(players[i], dt));
  if (!a.hp || !b.hp) {
    ko = knockout(players);
    thump(sound);
    freeze = stop;
    burst = 0.46;
    padFeedback.vibrate(0, [45, 40, 110]);
    padFeedback.vibrate(1, [45, 40, 110]);
  } else if (!remaining) finish();
}
function render(dt) {
  advanceMarket(dt);
  if (freeze <= 0) t += dt;
  players.forEach((f, i) => poses[i].pose(f, t, Math.abs(f.x - players[1 - i].x)));
  // Resolve contact on the first visible frame, after both rigs have posed.
  // A parry can cancel an attack, in which case keep the defensive contact.
  if (impactActor >= 0) {
    if (players[impactActor].attack?.hit) {
      const point = poses[impactActor].strikePoint;
      flash.position.set(point.x, point.y, 0.36);
      for (const spark of sparks) spark.position.copy(flash.position);
    }
    impactActor = -1;
  }
  burst = Math.max(0, burst - (freeze > 0 ? 0 : dt * 0.92));
  hitLight.position.copy(flash.position);
  hitLight.color.copy(flash.material.color);
  hitLight.intensity = burst * burst * 33;
  flash.material.opacity = Math.min(1, burst * 5);
  flash.scale.set(1.2 + burst * 3, 0.28 + burst * 3.6, 1);
  sparks.forEach((o) => {
    o.visible = burst > 0;
    if (!burst) return;
    o.translateX(Math.min(0.04, dt) * o.userData.speed * 0.875);
    o.scale.x = burst * o.userData.speed * 0.29;
    o.material.opacity = Math.min(1, burst * 6);
  });
  const [a, b] = players;
  const zoom = ko && !reduce.matches ? 1 - T.MathUtils.smoothstep(ko.age, 0.16, 0.64) : 0;
  const down = (b.fall || 0) * -b.face + (a.fall || 0) * -a.face;
  const center = (a.x + b.x) / 2 + 0.38 * down + zoom * (flash.position.x - (a.x + b.x) / 2) * 0.5;
  const z = Math.max(
    5.64 +
      0.54 * Math.max(a.fall || 0, b.fall || 0) -
      zoom * 1.12 -
      burst * 0.68 +
      Math.max(a.y, b.y) * 1.45,
    ((Math.abs(a.x - b.x) + 3.2) * 1.46) / camera.aspect,
  );
  if (reduce.matches) shake = 0;
  shake *= Math.exp(-13 * dt);
  const orbit = live ? 0.1 * Math.cos(t * 0.64) + center * 0.032 : 0.18 * Math.sin(t * 0.52 + 0.84);
  camera.position.set(
    center + Math.sin(orbit) * z + (Math.random() - 0.5) * shake,
    1.3 + Math.cos(t * 0.83) * 0.1 + (Math.random() - 0.5) * shake,
    Math.cos(orbit) * z,
  );
  camera.lookAt(center, 1.58 + zoom * 0.29 + Math.max(a.y, b.y) * 0.32, 0);
  const seconds = String(Math.ceil(remaining));
  if (timer.textContent !== seconds) timer.textContent = seconds;
  players.forEach((f, i) => {
    const ui = hud[i];
    const label =
      (i ? "Kai" : "Mei") +
      "   /   " +
      (names[i].slice(0, 11) || (i || cpuFirst() ? "CPU" : "P1")) +
      "   ·   " +
      f.score +
      (wins[i] ? "   ★".repeat(wins[i]) : "");
    const span = ui.querySelector("span");
    if (span.textContent !== label) span.textContent = label;
    ui.style.setProperty("--hp", f.hp + "%");
    ui.style.setProperty("--heat", f.heat + "%");
    ui.classList.toggle("ready", f.heat === 100);
    const move = { uppercut: "Uppercut", sweep: "Sweep", body: "Body kick", high: "High kick" }[
      f.lastMove
    ];
    const callout =
      f.salute > 0.03 || f.fall > 0.85
        ? ""
        : f.parry
          ? "Parry!"
          : f.lastMove === "hook"
            ? "Counter!"
            : f.combo > 1
              ? f.combo + " HITS" + (move ? " · " + move : "")
              : f.blocked
                ? "Guard"
                : f.heat === 100
                  ? "Heat!"
                  : "";
    const message = ui.querySelector("b");
    if (message.textContent !== callout) {
      message.classList.toggle("named", callout.includes("·"));
      message.textContent = callout;
      if (callout && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        message.animate(
          [
            { scale: "1.48", opacity: 0.25 },
            { scale: "1", opacity: 1 },
          ],
          { duration: 165, easing: "ease-out" },
        );
    }
    const arc = arcs[i],
      attack = f.attack;
    arc.visible = !!attack && !reduce.matches;
    if (arc.visible) {
      const point = poses[i].strikePoint;
      const progress = attack.time / attack.start;
      const kick = attack.kick;
      const sx =
        f.face *
        (attack.kind === "uppercut" ? 0.24 : kick ? Math.min(1.79, Math.abs(point.x - f.x)) : 0.59);
      const sy =
        attack.kind === "uppercut"
          ? 1.42
          : attack.kind === "sweep"
            ? -0.22
            : attack.kind === "body"
              ? 0.39
              : kick
                ? 1
                : attack.side > 0
                  ? -0.35
                  : 0.21;
      // The tip of the ribbon is at (1, .875) in local coordinates.
      arc.scale.set(sx, sy, 1);
      arc.position.set(point.x - sx, point.y - 0.875 * sy, -0.36);
      arc.material.opacity =
        (kick ? 0.96 : 0.64) *
        T.MathUtils.smoothstep(progress, 0.42, 0.92) *
        (1 - T.MathUtils.smoothstep(progress, 1.02, 1.5));
    }
  });
  if (ko && ko.age < 0.105 && !reduce.matches) impactCut(renderer, scene, camera);
  else litScene(scene, camera);
  drawInk(ko, camera, flash.position, reduce.matches);
}
let last = performance.now(),
  slow = 0;
function frame(now) {
  const dt = Math.min(0.18, (now - last) / 1000);
  if (dt > 0.039 && quality > 0.85 && ++slow > 6) {
    quality = Math.max(0.84, Math.min(1, quality) * 0.78);
    slow = 0;
    resize();
  }
  last = now;
  const steps = Math.ceil(dt * 120);
  for (let j = 0; j < steps; j++) update(dt / steps);
  render(dt);
  requestAnimationFrame(frame);
}

// Accept an early Start input, but keep the clock stopped until both rigs exist.
Promise.all(poses.map((rig) => rig.ready))
  .then(() => {
    last = performance.now();
    requestAnimationFrame(frame);
  })
  .catch((error) => {
    console.error(error);
    main.hidden = false;
    main.querySelector("p").textContent = "The fighters did not load.";
    const button = main.querySelector("button");
    button.textContent = "Reload";
    button.onclick = () => location.reload();
  });
