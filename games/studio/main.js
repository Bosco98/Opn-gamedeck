import { loadTrail } from "./rushTrail.js";
import { rush, settings, levels } from "./rush.js";
import { loadLandscape } from "./rushLandscape.js";
import { loadRushBike } from "./rushBike.js";
import { disciplines } from "./rushRide.js";
import { loadSunsetModels } from "./sunsetAssets.js";
import { sunset } from "./sunset.js";
import { runs } from "./sunsetRide.js";
import "./sunset.css";
let run = "rain";
import { events } from "./orchardModes.js";
let selectedMode = "classic";
import { calendar, drivers, chassis, routes } from "./festival.js";
const entry = calendar();
let previewSlot = 0;
import { orchardHud, routePreview } from "./orchardHud.js";
import { clubs } from "./palette.js";

import { squad } from "./football.js";
import * as T from "three";
import { connect } from "../runtime.js";
import { course } from "./course.js";
import { profiles } from "./street.js";
import { court } from "./court.js";
import "./style.css";
import "./football.css";
import "./orchard.css";

const titles = {
  goldengoal: [
    "Golden Goal",
    "Rio de Janeiro   •   3 v 3 futsal",
    "#ffcf37",
    "First to 3 or lead after 2 minutes. Aim up or down and release in green.",
    "Shoot or tackle · Pass or switch · Sprint · Step over",
  ],
  nightshift: [
    "Night Shift",
    "Pier 36   /   Rooftop 3 on 3",
    "#ff773f",
    "First to 11 wins. Release in the green zone to shoot. Sprint into the lane for a dunk.",
    "Shoot, steal or rebound · Pass or switch · Sprint · Trick or block",
  ],
  rally: [
    "Rocket Orchard",
    "Citrus cup   /   Two laps",
    "#ffdc58",
    "Follow a kart for speed. Drift through turns and release to boost. Hit ramps and collect gadgets.",
    "Gas · Drift · Gadget · Brake",
  ],
  timber: [
    "Copper Rush",
    "Redwood park   /   Downhill",
    "#ffe485",
    "Race to the foot of the valley. Jump off the ramps and finish a rotation before landing to earn speed.",
    "Pedal · Jump · Spin · Brake",
  ],
  terrace: [
    "Sunset Lines",
    "Bayside   /   Skate session",
    "#ffb7de",
    "Link tricks for 3,000 points. Jump onto a pink rail and hold grind. Stay on the ground for 2.5 seconds to bank your chain.",
    "Push · Ollie · Kickflip · Grind",
  ],
  pass: [
    "Cloud Passage",
    "The Sky Viaduct   /   1,280 m",
    "#83ffed",
    "Beat the clock. Take the jade arch for 1 second or jump the amber barrier for 3 seconds and a burst of speed. In pairs, each gate adds half the time. Both riders must finish.",
    "Pedal · Jump · Tuck · Brake",
  ],
};
const request = new URLSearchParams(location.search).get("game");
const game = Object.hasOwn(titles, request) ? request : "nightshift";
const mountain = game === "pass";
let passGame;
const cycling = game === "timber";
const skating = game === "terrace";
const soccer = game === "goldengoal",
  rooftop = soccer || game === "nightshift";
const lineupProfiles = soccer ? squad : profiles;
const [name, tag, color, goal, keys] = titles[game];
document.title = name;
document.body.dataset.title = game;
document.body.style.setProperty("--accent", color);
const $ = (s) => document.querySelector(s);
const panel = $("section"),
  bar = $("header");
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.setPixelRatio(
  Math.min(
    devicePixelRatio,
    1.5,
    Math.sqrt(2304000 / (innerWidth * innerHeight)),
  ),
);
document.body.append(renderer.domElement);
const camera = new T.PerspectiveCamera(63, 1, 0.08, 450);
let fresh = true;
let scene,
  step,
  players = 1,
  state = "title",
  actions = [],
  audio;
const blank = () => ({
  x: 0,
  y: 0,
  a: false,
  b: false,
  xBtn: false,
  yBtn: false,
  press: {},
});
const inputs = [blank(), blank()];
function fx(frequency, duration = 0.09) {
  if (!audio) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.frequency.value = frequency;
  o.frequency.exponentialRampToValueAtTime(frequency * 0.48, t + duration);
  g.gain.value = 0.065;
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(t + duration);
}
// Short, damped wheel impacts. Cache the noise and resonance per surface.
const contactBuffers = new Map();
function roadSound(kind, strength) {
  if (audio?.state !== "running") return;
  const land = kind === "land",
    grit = kind === "grit",
    splash = kind === "splash";
  if (!contactBuffers.has(kind)) {
    const rate = audio.sampleRate;
    const buffer = audio.createBuffer(
      1,
      Math.ceil(rate * (splash ? 0.32 : land ? 0.19 : 0.09)),
      rate,
    );
    const data = buffer.getChannelData(0);
    let noise = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      noise += (Math.random() * 2 - 1 - noise) * (grit ? 0.52 : 0.28);
      if (splash) {
        data[i] =
          noise *
          Math.min(1, t * 140) *
          Math.exp(-10 * t) *
          (1.35 + 0.42 * Math.sin(136 * t));
        continue;
      }
      const thud = Math.sin(2 * Math.PI * (land ? 82 : 235) * t);
      data[i] =
        Math.min(1, t * 800) *
        (noise + (grit ? 0 : 0.55 * thud)) *
        Math.exp(-t * (land ? 37 : grit ? 55 : 98));
    }
    contactBuffers.set(kind, buffer);
  }
  const source = audio.createBufferSource(),
    gain = audio.createGain();
  source.buffer = contactBuffers.get(kind);
  gain.gain.value = strength * (splash ? 0.48 : land ? 0.46 : 0.14);
  source.connect(gain).connect(audio.destination);
  source.start();
}
let instruments;
function hud(...parts) {
  if (game === "rally") return instruments?.();
  parts.forEach((s, i) => {
    if (bar.children[i].textContent !== String(s))
      bar.children[i].textContent = s;
  });
}
function show(mode, title, detail, items) {
  const holdGas =
    (game === "rally" || skating || cycling || mountain) &&
    ((mode === "pause" && state === "play") ||
      (mode === "play" && state === "pause" && !fresh));
  navigating = false;
  state = mode;
  panel.dataset.mode = mode;
  panel.querySelector(".ratings")?.remove();
  // A held direction may produce no new events after restart. Preserve axes
  // through pause/results, but never replay a shot or menu button.
  const keepDirection = rooftop && mode !== "title" && mode !== "lineup";
  if (!keepDirection && !holdGas) held.clear();
  actions = items;
  panel.hidden = mode === "play";
  bar.hidden = !panel.hidden;
  inputs.forEach((i) =>
    Object.assign(
      i,
      blank(),
      holdGas
        ? { a: i.a, x: i.x, y: i.y }
        : keepDirection
          ? { x: i.x, y: i.y }
          : {},
    ),
  );
  $("small").textContent =
    mode === "title"
      ? game === "rally"
        ? events[selectedMode].name +
          " / " +
          routes[entry.circuit] +
          "   /   " +
          entry.laps +
          (entry.laps === 1 ? " lap" : " laps")
        : tag
      : name;
  $("h1").textContent = title;
  $("p").textContent =
    game === "rally" &&
    ["title", "pause"].includes(mode) &&
    selectedMode !== "classic"
      ? events[selectedMode].rule
      : detail;
  $("nav").replaceChildren(
    ...items.map(([label, cb]) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = cb;
      return b;
    }),
  );
  $("footer").textContent =
    "J K L I   /   A B X Y     " +
    (selectedMode === "heist"
      ? "Gas · Drift · Bank · Brake"
      : selectedMode === "ghost"
        ? "Gas · Drift · — · Brake"
        : keys) +
    "\nWASD or arrows to move   ·   P to pause" +
    (players === 2 || mode === "title" ? "   ·   P2 arrows + 1 2 3 4" : "") +
    (mode === "title"
      ? "\nEnter or A for solo   ·   2 or B for two players"
      : "");
  if (mountain) {
    $("footer").textContent =
      "W  Pedal     A D  Steer     Space  Jump     L  Tuck     S  Brake     P  Pause\nPad  A B X Y    ·    P2  Arrows + 1 2 3 4";
  }
  if (cycling) {
    if (mode === "title" || mode === "pause") {
      $("small").textContent =
        "Copper Pass   /   " + disciplines[settings.mode].name;
      $("p").textContent = disciplines[settings.mode].rule;
    }
    $("footer").textContent =
      "W  Pedal    A D  Steer    S  Brake    Space  Jump / Style    L  Flip    P  Pause\nPad  A  Pedal    B  Jump / Style    X  Flip    Y  Brake     ·     P2  Arrows + 1 2 3 4";
  }
  if (skating) {
    document.body.dataset.run = run;
    if (mode === "title" || mode === "pause") {
      $("small").textContent = "Sunset Lines   /   " + runs[run].name;
      $("p").textContent = runs[run].rule;
      if (mode === "title") $("h1").innerHTML = "Sunset <span>Lines</span>";
    }
    if (run !== "park")
      $("footer").textContent =
        "J / A Push    K / B Jump    L / X Slide    I / Y " +
        (run === "sky" ? "Surge" : "Flip") +
        "\nSteer with WASD or arrows · Space Slide · P Pause" +
        (players === 2 || mode === "title" ? "\nP2   Arrows + 1 2 3 4" : "");
  }
  if (rooftop && (mode === "title" || mode === "pause")) {
    courtLegend();
    if (soccer && mode === "title")
      $("p").textContent = "2 MIN   /   FIRST TO 3   /   SUDDEN DEATH";
    if (mode === "title") {
      const word = document.createElement("span");
      word.textContent = name.split(" ")[1];
      $("h1").replaceChildren(name.split(" ")[0] + " ", word);
    }
  }
}
function courtLegend() {
  const footer = $("footer");
  footer.replaceChildren();
  for (const [key, label] of [
    ["WASD", "Move"],
    ["J", soccer ? "Shoot / Tackle" : "Shoot / Steal"],
    ["K", "Pass / Switch"],
    ["L", "Sprint"],
    ["I", soccer ? "Step over" : "Trick"],
    ["P", "Pause"],
  ]) {
    const item = document.createElement("span"),
      cap = document.createElement("kbd");
    cap.textContent = key;
    item.append(cap, label);
    footer.append(item);
  }
  const line = document.createElement("div");
  line.textContent =
    "Pad  A / B / X / Y     ·     Player 2  Arrows + 1 / 2 / 3 / 4";
  footer.append(line);
}
function end(title, detail, heat) {
  if (cycling && heat) {
    show("results", title, detail, [
      [
        "Heat 2",
        () => {
          settings.heat = heat;
          start(players);
        },
      ],
      ["Main menu", home],
    ]);
    return;
  }
  if (cycling) settings.heat = null;
  show("results", title, detail, [
    ["Play again", () => start(players)],
    ["Main menu", home],
  ]);
}
const starters = [0, 3];
let portrait = 0;
function lineup(id) {
  portrait = id;
  fresh = false;
  const t = Number(id >= 3),
    p = lineupProfiles[id];
  show("lineup", p.name, p.signature + "  /  " + p.description, [
    [
      "Start " + p.name,
      () => {
        starters[t] = id;
        home();
      },
    ],
    ["Next player", () => lineup((id + 1) % 6)],
    ["Back", home],
  ]);
  $("small").textContent =
    (soccer ? clubs[t] + " FC" : t ? "Blaze" : "Volt") +
    (soccer ? "   /   Kickoff" : "   /   Starting ball handler");
  const grid = document.createElement("div");
  grid.className = "ratings";
  for (const key of ["speed", "handle", "shot", "finish", "defense"]) {
    const row = document.createElement("div");
    row.textContent = soccer && key === "handle" ? "dribble" : key;
    const bar = document.createElement("i");
    bar.style.setProperty("--rating", p[key] * 10 + "%");
    row.append(bar, String(p[key]));
    grid.append(row);
  }
  const choices = document.createElement("aside");
  for (const [i, player] of lineupProfiles.entries()) {
    const choice = document.createElement("button");
    choice.textContent = player.name;
    choice.setAttribute("aria-pressed", String(id === i));
    choice.onclick = () => lineup(i);
    choices.append(choice);
  }
  grid.append(choices);
  $("nav").before(grid);
  $("footer").textContent = soccer
    ? "Move to aim a pass. Step over to dodge a tackle.\nPress Switch to take the nearest teammate."
    : "Trick + sideways   /   Crossover     •     Back   /   Behind the back\nForward   /   Through the legs     •     Neutral   /   Spin";
}
function garage(selected = 0) {
  const rows = [
    ["P1 driver", drivers[entry.driver[0]], () => changeDriver(0)],
    ["P2 driver", drivers[entry.driver[1]], () => changeDriver(1)],
    [
      "Chassis",
      chassis[entry.kart],
      () => {
        entry.kart = (entry.kart + 1) % 3;
      },
    ],
    [
      "Circuit",
      routes[entry.circuit],
      () => {
        entry.circuit = (entry.circuit + 1) % 3;
      },
    ],
    [
      "Laps",
      String(entry.laps),
      () => {
        entry.laps = (entry.laps % 3) + 1;
      },
    ],
  ];
  function changeDriver(slot) {
    previewSlot = slot;
    do entry.driver[slot] = (entry.driver[slot] + 1) % drivers.length;
    while (entry.driver[slot] === entry.driver[1 - slot]);
  }
  show(
    "garage",
    "Garage",
    ["Fast launch", "Tight handling", "High top speed"][entry.kart],
    [["Back", home]],
  );
  const grid = document.createElement("div");
  grid.className = "ratings garage";
  const commands = rows.map(([label, value, change], i) => {
    const cycle = () => {
      change();
      setup();
      fresh = true;
      garage(i);
    };
    const button = document.createElement("button");
    for (const [tag, text] of [
      ["span", label],
      ["strong", value],
    ]) {
      const e = document.createElement(tag);
      e.textContent = text;
      button.append(e);
    }
    button.onclick = cycle;
    grid.append(button);
    return [label + " · " + value, cycle];
  });
  actions = [...commands, ...actions];
  grid.append(routePreview(entry.circuit));
  $("nav").before(grid);
  grid.children[selected].focus({ preventScroll: true });
  $("footer").textContent =
    "Select a row to change it. Both players use the selected chassis.";
}
function modeMenu() {
  const icons = {
    classic: "M5 35V5h29l-6 9 6 9H9v12zM10 9v5h5V9zm5 5v5h5v-5zm5-5v5h5V9z",
    heist:
      "M20 13Q21 3 31 4Q30 13 20 13M20 15C4 6 0 27 14 36L20 34 26 36C40 27 36 6 20 15M10 23L15 18 13 25Z",
    knockout: "M4 4h9l7 10 7-10h9L25 20l11 16h-9l-7-10-7 10H4l11-16Z",
    ghost:
      "M4 36V19a16 16 0 1 1 32 0v17l-8-6-8 6-8-6ZM11 14v8h5v-8zm13 0v8h5v-8z",
  };
  show("events", "Race modes", "", [
    ...Object.entries(events).map(([id, event]) => [
      event.name,
      () => {
        selectedMode = id;
        home();
      },
    ]),
    ["Back", home],
  ]);
  const buttons = $("nav").children;
  Object.entries(events).forEach(([id, event], i) => {
    const b = buttons[i];
    b.setAttribute("aria-label", event.name);
    b.setAttribute("aria-pressed", id === selectedMode);
    b.innerHTML =
      '<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' +
      icons[id] +
      '"/></svg><span>' +
      event.name +
      "<em>" +
      event.tag +
      "</em></span>";
    b.onfocus = b.onpointerenter = () => {
      $("footer").textContent = event.rule;
    };
    if (id === selectedMode) b.focus();
  });
}
function chooseRun() {
  show("runs", "Choose a ride", "", [
    ...Object.entries(runs).map(([id, r]) => [
      r.name,
      () => {
        run = id;
        fresh = false;
        home();
      },
    ]),
    ["Back", home],
  ]);
  $("footer").textContent = runs[run].rule;
  for (const [i, [id, r]] of Object.entries(runs).entries()) {
    const b = $("nav").children[i];
    b.onfocus = b.onpointerenter = () => {
      $("footer").textContent = r.rule;
    };
    b.setAttribute("aria-pressed", id === run);
    if (id === run) b.focus();
  }
}
function rushModes() {
  show("runs", "Events", "Choose your goal for this descent.", [
    ...Object.entries(disciplines).map(([id, d]) => [
      d.name,
      () => {
        settings.mode = id;
        fresh = false;
        home();
      },
    ]),
    ["Back", home],
  ]);
}
function home() {
  if (cycling) settings.heat = null;
  previewSlot = 0;
  if ((game === "rally" || skating || cycling || mountain) && !fresh) {
    players = 1;
    fresh = true;
    setup();
    document.body.dataset.split = "false";
  }
  show("title", name, goal, [
    ["Solo", () => start(1)],
    ["Two players", () => start(2)],
    ...(cycling
      ? [
          ["Events", rushModes],
          [
            "CPU · " + levels[settings.level],
            () => {
              settings.level = (settings.level + 1) % levels.length;
              home();
              $("nav").lastChild.focus();
            },
          ],
        ]
      : []),
    ...(skating ? [["Modes", chooseRun]] : []),
    ...(game === "rally"
      ? [
          ["Modes", modeMenu],
          ["Garage", () => garage()],
        ]
      : []),
    ...(step.portrait ? [["Lineup", () => lineup(starters[0])]] : []),
  ]);
}
function play() {
  show("play", "", "", []);
}
function pause() {
  step?.cancelGather?.();
  if (state === "play")
    show("pause", "Paused", goal, [
      ["Resume", play],
      ["Restart", () => start(players)],
      ["Main menu", home],
    ]);
}
function setup(racing = false) {
  const resources = new Set();
  scene?.traverse((o) => {
    if (o.shadow) o.shadow.dispose();
    if (o.geometry) resources.add(o.geometry);
    for (const m of [o.material].flat())
      if (m) {
        resources.add(m);
        for (const map of [m.map, m.normalMap, m.roughnessMap])
          if (map) resources.add(map);
      }
    if (o.isInstancedMesh || o.isReflector) o.dispose();
    o.material?.uniforms?.mask?.value?.dispose();
  });
  resources.forEach((r) => r.dispose());
  scene = new T.Scene();
  step = (
    rooftop
      ? court
      : mountain
        ? passGame
        : cycling
          ? rush
          : skating && run !== "park"
            ? sunset
            : course
  )({
    bar,
    scene,
    starters,
    entry: {
      ...entry,
      mode: skating ? run : racing ? selectedMode : "classic",
    },
    camera,
    players,
    inputs,
    hud,
    end,
    fx,
    roadSound,
    game,
  });
  if (skating && run === "park") bar.innerHTML = "<b></b><b></b><b></b>";
  if (step.race) instruments = orchardHud(bar, step.race, players);
  step(0);
}
function start(n) {
  if (
    step.portrait ||
    n !== players ||
    !fresh ||
    (game === "rally" && step.race.mode !== selectedMode)
  ) {
    if (game === "rally" || skating || cycling || mountain) {
      held.clear();
      inputs.forEach((input) => Object.assign(input, blank()));
    }
    players = n;
    setup(true);
  }
  document.body.dataset.split = String(n === 2 && !rooftop);
  fresh = false;
  play();
  fx(430);
}
let navigating = false;
function onInput(i, event, d = {}) {
  const p = inputs[i];
  if (!p) return;
  if (event === "start" || event === "pause") {
    if (state === "play") pause();
    else actions[0]?.[1]();
    return;
  }
  if (
    event === "move" &&
    rooftop &&
    (state === "pause" || state === "results")
  ) {
    p.x = d.x;
    p.y = d.y;
    return;
  }
  if (
    (game === "rally" || skating || cycling || mountain) &&
    state === "pause"
  ) {
    if (event === "buttonUp" && d.button === "a") p.a = false;
    if (event === "move") {
      p.x = d.x;
      p.y = d.y;
    }
  }
  if (state !== "play") {
    if (
      (game === "rally" || skating || cycling || mountain) &&
      event === "move"
    ) {
      const axis = Math.abs(d.y) > Math.abs(d.x) ? d.y : d.x;
      if (!navigating && Math.abs(axis) > 0.55) {
        const buttons = Array.from(panel.querySelectorAll("button"));
        const n = buttons.indexOf(document.activeElement);
        buttons[
          (Math.max(0, n) + Math.sign(axis) + buttons.length) % buttons.length
        ]?.focus();
        navigating = true;
      } else if (Math.abs(axis) < 0.3) navigating = false;
      return;
    }
    if (event === "buttonDown") {
      if (skating && state === "title" && d.button === "y") chooseRun();
      else if (game === "rally" && state === "title" && d.button === "y")
        modeMenu();
      else if (game === "rally" && state === "title" && d.button === "x")
        garage();
      else if (
        (game === "rally" || skating || cycling || mountain) &&
        d.button === "a" &&
        panel.contains(document.activeElement)
      )
        document.activeElement.click();
      else if (d.button === "x" && state === "title" && step.portrait)
        lineup(starters[0]);
      else if (state === "lineup" && d.button === "x")
        lineup((portrait + 1) % 6);
      else if (d.button === "a") actions[0]?.[1]();
      else if (d.button === "b") state === "title" ? start(2) : home();
    }
    return;
  }
  if (event === "move") {
    p.x = d.x;
    p.y = d.y;
  }
  if (event === "buttonDown" || event === "buttonUp") {
    const k = { a: "a", b: "b", x: "xBtn", y: "yBtn" }[d.button];
    if (!k) return;
    const down = event === "buttonDown";
    if (down && !p[k]) p.press[d.button] = true;
    p[k] = down;
  }
}
const held = new Set();
function keyboard(e) {
  const down = e.type === "keydown",
    k = e.code;
  if (e.repeat) return;
  if (k === "KeyP" || k === "Escape") {
    e.preventDefault();
    if (down) {
      if (state === "play") pause();
      else if (state === "pause") play();
      else home();
    }
    return;
  }
  if (
    down &&
    state !== "play" &&
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(k)
  ) {
    e.preventDefault();
    const buttons = [...document.querySelectorAll("section button")];
    const selected = Math.max(0, buttons.indexOf(document.activeElement));
    const offset = ["ArrowLeft", "ArrowUp"].includes(k) ? -1 : 1;
    buttons[(selected + buttons.length + offset) % buttons.length]?.focus();
    return;
  }
  if (
    down &&
    state !== "play" &&
    ["Enter", "Space"].includes(k) &&
    document.activeElement?.matches("section button")
  )
    return;
  if (down && state !== "play" && ["Enter", "Space", "Digit2"].includes(k)) {
    e.preventDefault();
    actions[k === "Digit2" && state === "title" ? 1 : 0]?.[1]();
    return;
  }
  const idx = [
    "KeyJ",
    "KeyK",
    "KeyL",
    "KeyI",
    "Digit1",
    "Digit2",
    "Digit3",
    "Digit4",
    "Space",
  ].indexOf(k);
  if (idx >= 0) {
    e.preventDefault();
    onInput(idx >= 4 && idx < 8 ? 1 : 0, down ? "buttonDown" : "buttonUp", {
      button:
        (cycling || mountain) && k === "Space"
          ? "b"
          : skating && run !== "park" && k === "Space"
            ? "x"
            : "abxy"[idx % 4],
    });
    return;
  }
  if (!/^Arrow|^Key[WASD]$/.test(k)) return;
  e.preventDefault();
  down ? held.add(k) : held.delete(k);
  const arrows = k.startsWith("Arrow");
  const [l, r, u, b] = arrows
    ? ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]
    : ["KeyA", "KeyD", "KeyW", "KeyS"];
  onInput(arrows && players === 2 ? 1 : 0, "move", {
    x: held.has(r) - held.has(l),
    y: held.has(b) - held.has(u),
  });
}

for (const type of ["pointerdown", "keydown"])
  addEventListener(
    type,
    () => {
      audio ??= new AudioContext();
      audio.resume();
    },
    { once: true, capture: true },
  );
addEventListener("blur", () => {
  step?.cancelGather?.();
  held.clear();
  inputs.forEach((i) => Object.assign(i, blank()));
});
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
let last = performance.now();
function render(now) {
  const dt = Math.max(0, Math.min(0.075, (now - last) / 1000));
  last = now;
  if (step.portrait && (state === "lineup" || state === "title")) {
    step.portrait(
      state === "lineup" ? portrait : starters[0],
      now * 0.001,
      state === "title",
    );
  }
  if (state === "play") {
    step(dt);
    inputs.forEach((p) => (p.press = {}));
  }
  const showcase =
    step.preview &&
    (state === "title" ||
      state === "garage" ||
      state === "events" ||
      state === "runs");
  if (showcase) step.preview(previewSlot, now * 0.001);
  if (step.view && players === 2 && !showcase) {
    renderer.setScissorTest(true);
    for (let i = 0; i < 2; i++) {
      const w = innerWidth / 2;
      renderer.setViewport(i * w, 0, w, innerHeight);
      renderer.setScissor(i * w, 0, w, innerHeight);
      camera.aspect = w / innerHeight;
      camera.updateProjectionMatrix();
      step.view(i);
      renderer.render(scene, camera);
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, innerWidth, innerHeight);
  } else {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(render);
}

function boot() {
  setup();
  home();
  for (const type of ["keydown", "keyup"]) addEventListener(type, keyboard);
  window.deckScreen = () => state;
  connect({
    game,
    profile: "classic",
    maxPlayers: 2,
    playing: () => state === "play",
    menu: () =>
      state === "play" ? null : { title: $("h1").textContent, actions },
    pause,
    onInput,
    onLeave: (i) => {
      if (inputs[i]) Object.assign(inputs[i], blank());
      if (i < players) pause();
    },
  });

  requestAnimationFrame(render);
}
if (skating || cycling || mountain) {
  $("h1").textContent = name;
  $("p").textContent =
    mountain || cycling ? "Loading the pass…" : "Loading the coast…";
  (mountain
    ? Promise.all([import("./cloud/game.ts"), import("./cloud/light.ts")]).then(
        ([game, light]) => {
          passGame = game.passage;
          return light.loadPass();
        },
      )
    : cycling
      ? Promise.all([loadRushBike(), loadLandscape(), loadTrail()])
      : loadSunsetModels()
  )
    .then(boot)
    .catch((error) => {
      console.error(error);
      $("p").textContent = "The course could not load. Reload to try again.";
    });
} else boot();
