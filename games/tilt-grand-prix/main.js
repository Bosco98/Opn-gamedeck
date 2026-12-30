import { roadOffset } from "./road.js";
import { startRace, drive, finishRace } from "./audio.js";
import { Race, modes, tick as dt } from "./events.js";
import * as T from "three";
import { connect } from "../runtime.js";
import { addMarkers } from "../art/markers.js";
import { scenery } from "./scenery.js";
import { tireSpray } from "./spray.js";
import { coupe } from "./car.js";
import { track, length, bend, grid, rank, clamp, routes, routeIndex, selectRoute } from "./circuit.js";

const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
const scene = new T.Scene();
let sky;
// Use a small lighting probe to bound the cost of BRDF prefiltering on startup.

function updateProbe() {
  const probe = sky.userData.panorama;
  if (!probe?.image || scene.environment) return;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  canvas.getContext("2d").drawImage(probe.image, 0, 0, 256, 128);
  // Match the warm horizon in the skybox and the cold, blue fill on the roof.
  const ctx = canvas.getContext("2d");
  const sunset = ctx.createLinearGradient(0, 0, 0, 128);
  sunset.addColorStop(0, "#203871b0");
  sunset.addColorStop(0.33, "#ac5b5d52");
  sunset.addColorStop(0.45, "#ff995299");
  sunset.addColorStop(0.54, "#48355199");
  sunset.addColorStop(1, "#071327bd");
  ctx.fillStyle = sunset;
  ctx.fillRect(0, 0, 256, 128);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.mapping = T.EquirectangularReflectionMapping;
  scene.environment = texture;
  scene.environmentIntensity = 1.42;
}
scene.add(new T.HemisphereLight(0xe1deff, 0x735154, 1.08));
const sun = new T.DirectionalLight(0xffb875, 3.18);
sun.position.set(-33, 25, -94);
scene.add(sun);
// Keep one scenery group per route. Switching courses does not reload
// the iframe or disconnect any paired controllers.
const landscapes = [];
function loadTrack(index) {
  selectRoute(index);
  if (!landscapes[index]) {
    const group = new T.Group();
    const dome = scenery(group);
    const markers = [];
    for (let s = 0; s < length; s += 20)
      for (const side of [-1, 1]) markers.push(track(s, roadOffset(6.86 * side)).p);
    addMarkers(group, markers);
    scene.add(group);
    landscapes[index] = { group, dome };
  }
  landscapes.forEach(({ group }, i) => (group.visible = index === i));
  const active = landscapes[index];
  sky = active.dome;
  scene.fog = active.group.fog;
  sun.color.set([0xffb875, 0xcfe8ff, 0x8ca7fa][index]);
  sun.intensity = [3.18, 2.75, 1.25][index];
}
loadTrack(0);
let cars = grid(),
  time = 0,
  phase = "menu",
  duo = false,
  players = 1;
const models = cars.map((c) => coupe(c.id));
scene.add(...models);
const updateSpray = tireSpray(scene);
const menu = document.querySelector("#menu"),
  start = document.querySelector("#start");
const record = document.querySelector("#record"),
  second = document.querySelector("#second");
function clock(t) {
  const ticks = Math.round(t * 100);
  return Math.floor(ticks / 6000) + ":" + ((ticks % 6000) / 100).toFixed(2).padStart(5, "0");
}
const modeButtons = Array.from(document.querySelectorAll("#modes button"));
const title = document.querySelector("h1"),
  note = document.querySelector("#description"),
  paceButton = document.querySelector("#pace");
let selection = 0,
  pace = 1,
  race;
const levels = ["Club", "Sport", "Pro"];
function recordKey() {
  return "alta-v3-" + routeIndex + "-" + modes[selection].id + "-" + (selection === 2 ? 0 : pace);
}
function stored() {
  try {
    return JSON.parse(localStorage.getItem(recordKey()));
  } catch {
    return null;
  }
}
function choose(index) {
  if (phase === "race") return;
  selection = (index + modes.length) % modes.length;
  phase = "menu";
  title.innerHTML = "Tilt<br>Grand Prix";
  start.textContent = "RACE   ›";
  const mode = modes[selection];
  modeButtons.forEach((btn, i) => btn.setAttribute("aria-pressed", String(selection === i)));
  document.querySelector(".kicker").textContent = routes[routeIndex].name + "   /   " + mode.name;
  note.textContent = mode.description;
  paceButton.hidden = mode.id === "trial";
  paceButton.textContent = "Rivals · " + levels[pace] + " [C]";
  const best = stored();
  record.textContent = best
    ? mode.id === "out"
      ? "Best finish   #" + best.place
      : (mode.id === "trial" ? "Best lap   " : "Best time   ") + clock(best.time)
    : "";
}
function changePace() {
  if (phase === "race" || modes[selection].id === "trial") return;
  pace = (pace + 1) % levels.length;
  choose(selection);
}
paceButton.onclick = changePace;
modeButtons.forEach((btn, i) => (btn.onclick = () => choose(i)));
choose(0);

function outline() {
  return Array.from({ length: 120 }, (_, i) => {
    const { p } = track((i * length) / 120);
    return p.x + "," + p.z;
  }).join(" ");
}
const trackButton = document.querySelector("#track");
function courseMenu() {
  const route = routes[routeIndex];
  trackButton.textContent = route.name + "  /  " + (length / 1000).toFixed(2) + " km    ›";
  document.querySelector("#surface").textContent = route.surface;
  const points = outline();
  document.querySelectorAll("polygon").forEach((p) => p.setAttribute("points", points));
}
function nextCourse() {
  if (phase === "race") return;
  loadTrack((routeIndex + 1) % routes.length);
  cars = grid();
  courseMenu();
  choose(selection);
}
trackButton.onclick = nextCourse;
const views = [0, 1].map((i) => {
  const div = document.createElement("div");
  div.className = "view";
  div.innerHTML =
    '<div class="gap"></div><div class="place"></div><div class="lap"></div><svg viewBox="-250 -235 500 470" class="map"><polygon points="' +
    outline() +
    '" fill="none" stroke="white" stroke-width="9"/>' +
    cars
      .map(
        (c) =>
          '<circle r="' +
          (c.id === i ? 20 : 11) +
          '" fill="' +
          (c.id === i ? "#ff392c" : "#102231") +
          '" stroke="white" stroke-width="3"/>',
      )
      .join("") +
    '</svg><div class="turbo">AUTO BOOST<div class="rail"><div class="fill"></div></div></div><div class="speed"></div><div class="status"></div>';
  document.querySelector("#hud").append(div);
  div.hidden = true;
  return {
    div,
    camera: new T.PerspectiveCamera(56, 1, 0.2, 1200),
    dots: div.querySelectorAll("circle"),
    ...Object.fromEntries(
      ["gap", "place", "lap", "fill", "speed", "status"].map((k) => [k, div.querySelector("." + k)]),
    ),
  };
});
courseMenu();
let resolution = 1,
  slowFrames = 0;
function resize() {
  renderer.setPixelRatio(resolution * Math.min(devicePixelRatio, 1.5, 1450 / innerWidth));
  renderer.setSize(innerWidth, innerHeight);
}
resize();
window.addEventListener("resize", resize);

const keys = new Set(),
  phones = new Set();
const blank = () => ({ turn: 0, gas: 0, brake: 0, drift: false, manual: false, shift: 0 });
const controls = [blank(), blank()];
const transmission = document.querySelector("#transmission");
let manualStart = false;
function toggleGears(slot) {
  if (phase !== "race") {
    manualStart = !manualStart;
    transmission.textContent = (manualStart ? "Manual" : "Auto") + "  [M]";
    transmission.setAttribute("aria-pressed", String(manualStart));
  } else if (slot < players && !paused) {
    const p = controls[slot];
    p.manual = !p.manual;
    p.shift = 0;
  }
}
transmission.onclick = () => toggleGears(0);
function input(slot) {
  if (slot === 0 && players === 2 && phones.has(1) && !phones.has(0) && !duo) return undefined;
  const k =
    slot === 0
      ? ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]
      : ["KeyA", "KeyD", "KeyW", "KeyS"];
  const p = controls[slot];
  return {
    turn: Number(keys.has(k[1])) - Number(keys.has(k[0])) || p.turn,
    gas: keys.has(k[2]) ? 1 : p.gas,
    brake: keys.has(k[3]) ? 1 : p.brake,
    manual: p.manual,
    shift: p.shift,
    drift: keys.has(slot === 0 ? "KeyX" : "KeyF") || p.drift,
  };
}
function updateSecond() {
  second.disabled = phones.has(1);
  second.classList.toggle("active", duo || phones.has(1));
  second.textContent = phones.has(1) ? "P2 CONNECTED" : duo ? "− PLAYER 2   [2]" : "+ PLAYER 2   [2]";
}
second.onclick = () => {
  duo = !duo;
  updateSecond();
  second.blur();
};
let paused = false;
const pausePanel = document.querySelector("#pause");
function togglePause() {
  if (phase !== "race") return;
  paused = !paused;
  pausePanel.hidden = !paused;
  if (paused) drive(time, cars, []);
}
function quit() {
  if (!paused) return;
  togglePause();
  finishRace();
  phase = "menu";
  cars = grid();
  time = 0;
  views.forEach((v) => (v.div.hidden = true));
  menu.hidden = false;
  choose(selection);
}
document.querySelector("#resume").onclick = togglePause;
document.querySelector("#quit").onclick = quit;
function begin() {
  if (phase === "race") return;
  startRace();
  players = duo || phones.has(1) ? 2 : 1;
  for (const p of controls) {
    p.manual = manualStart;
    p.shift = 0;
  }
  race = new Race(modes[selection], players, pace);
  cars = race.cars;
  const best = stored();
  if (selection === 2 && best?.splits?.length === 4) for (const c of cars) c.personal = best.splits;
  views.forEach((v) => {
    v.boosting = false;
    v.contact = false;
  });
  phase = "race";
  time = -2.25;
  menu.hidden = true;
  views.forEach(({ div }, i) => (div.hidden = i >= players));
}
function paddle(slot, dir) {
  if (phase !== "race" || paused || slot >= players || time < 0) return;
  const p = controls[slot];
  if (p.manual) p.shift = dir;
}
start.onclick = () => {
  begin();
};
window.addEventListener("keydown", (e) => {
  if (
    ![
      "Space",
      "Enter",
      "Digit2",
      "KeyX",
      "KeyM",
      "KeyF",
      "KeyC",
      "KeyP",
      "KeyR",
      "KeyQ",
      "KeyE",
      "KeyZ",
      "KeyT",
      "KeyA",
      "KeyD",
      "KeyW",
      "KeyS",
      "ShiftLeft",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
    ].includes(e.code)
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  if (e.code === "KeyM" || (phase === "race" && ["Space","ShiftLeft"].includes(e.code))) {
    toggleGears(e.code === "ShiftLeft" ? 1 : 0);
    return;
  }
  if (phase === "race" && e.code === "KeyP") {
    togglePause();
    return;
  }
  if (phase === "race" && paused && e.code === "KeyR") {
    quit();
    return;
  }
  if (phase === "race") {
    if (e.code === "KeyQ" || e.code === "KeyE") paddle(0, e.code === "KeyE" ? 1 : -1);
    if (e.code === "KeyZ" || e.code === "KeyC") paddle(1, e.code === "KeyC" ? 1 : -1);
  }
  if (phase !== "race") {
    if (e.code === "KeyT") {
      nextCourse();
      return;
    }
    if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
      choose(selection + (e.code === "ArrowLeft" ? -1 : 1));
      return;
    }
    if (e.code === "KeyC") {
      changePace();
      return;
    }
  }
  keys.add(e.code);
  if (e.code === "Digit2" && phase !== "race") second.click();
  if (["Enter"].includes(e.code)) {
    begin();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());
const padFeedback = connect({
  game: "racing",
  playing: () => phase==="race",
  profile: "tilt",
  pause: togglePause,
  menu(slot) {
    if (phase === "race") return paused ? {
      title: "Race paused",
      actions: [["Resume", togglePause], ["Restart race", () => { quit(); begin(); }], ["Race menu", quit]],
    } : null;
    return {
      title: routes[routeIndex].name + " · " + modes[selection].name,
      actions: [
        [phase === "results" ? "Race again" : "Start race", begin],
        ["Next track", nextCourse],
        ["Gears · " + (manualStart ? "Manual" : "Auto"), () => toggleGears(slot)],
        ...modes.map((mode,i) => [mode.name, () => choose(i)]),
        ...(selection === 2 ? [] : [["Rivals · " + levels[pace], changePace]]),
        ...(second.disabled ? [] : [[duo ? "Remove P2" : "Add P2", () => second.click()]])
      ],
    };
  },
  maxPlayers: 2,
  onJoin(slot) {
    phones.add(slot);
    updateSecond();
    if (slot === 1 && phase === "race" && race.mode.id !== "trial" && !cars[1].out) {
      players = 2;
      views[1].div.hidden = false;
    }
  },
  onLeave(slot) {
    phones.delete(slot);
    controls[slot] = blank();
    updateSecond();
    if (slot === 1 && !duo) {
      players = 1;
      views[1].div.hidden = true;
    }
  },
  onInput(slot, event, data) {
    const p = controls[slot];
    if (!p) return;
    if(event==="mode" && phase!=="race")return choose(selection+data.direction);
    if (event === "shift") {
      if (phase !== "race") {
        if (data.direction > 0) nextCourse();
        else changePace();
      } else paddle(slot, Math.sign(data.direction));
    }
    if (event === "tilt") p.turn = clamp(Number(data.value) || 0, -1, 1);
    if (event === "trigger")
      p[data.side === "left" ? "brake" : "gas"] = clamp(Number(data.value) || 0, 0, 1);
    if (event === "buttonDown" && data.button === "b") {
      if (phase !== "race") choose(selection + 1);
      else p.drift = true;
    }
    if (event === "buttonUp" && data.button === "b") p.drift = false;
    if (event === "start" && phase === "race") togglePause();
    if (event === "buttonDown" && data.button === "a") {
      if (phase !== "race") begin();
      else toggleGears(slot);
    }
  },
});

function results() {
  finishRace();
  phase = "results";
  menu.hidden = false;
  views.forEach((v) => (v.div.hidden = true));
  const people = cars.filter((c) => c.id < players && input(c.id));
  const trial = race.mode.id === "trial",
    out = race.mode.id === "out";
  const place = (c) => rank(c, cars);
  const order = (c) => (trial ? c.bestLap || Infinity : place(c));
  people.sort((a, b) => order(a) - order(b));
  const winner = people[0];
  const tied = trial && people.length === 2 && order(winner) === order(people[1]);
  const won = trial ? winner.bestLap : place(winner) === 1;
  title.textContent = tied
    ? "Dead heat"
    : won
      ? people.length > 1
        ? "P" + (winner.id + 1) + " wins"
        : trial
          ? "Lap complete"
          : "Victory"
      : out
        ? "Knocked out"
        : "Race complete";
  const best = stored();
  const elapsed = trial ? winner.bestLap : winner.finish;
  const improved = out ? !best || place(winner) < best.place : elapsed && (!best || elapsed < best.time);
  if (improved) {
    try {
      localStorage.setItem(
        recordKey(),
        JSON.stringify({ time: elapsed, place: place(winner), splits: winner.personal }),
      );
    } catch {}
  }
  record.textContent =
    people
      .map(
        (c) =>
          "P" +
          (c.id + 1) +
          "   " +
          (trial
            ? c.bestLap
              ? clock(c.bestLap)
              : "DNF"
            : "#" + place(c) + (out ? "" : c.finish ? "   " + clock(c.finish) : "   DNF")),
      )
      .join("   /   ") + (improved ? "   ·   New best" : "");
  note.textContent = trial
    ? "Lap times   ·   " + winner.lapTimes.map(clock).join("    /    ")
    : winner.passed.size +
      " clean passes   ·   " +
      winner.banks +
      " drift exits   ·   " +
      (winner.bestLap ? "Best lap " + clock(winner.bestLap) : "Survived " + Math.floor(time) + " s");
  start.textContent = "RETRY   ›";
}
function advance() {
  if (phase !== "race") return;
  race.advance(Array.from({ length: players }, (_, i) => input(i)));
  for (const p of controls) p.shift = 0;
  time = race.time;
  if (race.done) results();
}
function guidance(c) {
  if (c.out) return "Out  ·  #" + c.out;
  if (time <= 0) return Math.max(1, Math.ceil(-time / 0.75));
  if (time < 0.8) return c.launches ? "Perfect start" : "GO!";
  if (c.finish) return "Finish";
  if (c.flash) return "Contact";
  if (c.rejected) return "Rev limit";
  if (c.sectorNotice && (race.mode.id === "trial" || !c.splits.length)) {
    const label = c.splits.length ? "S" + c.splits.length : "Lap " + c.lapTimes.length;
    return (
      label +
      "  " +
      (c.delta != null
        ? (c.delta > 0 ? "+" : "") + c.delta.toFixed(2) + "s"
        : clock(c.splits.at(-1) ?? c.lapTimes.at(-1)))
    );
  }
  if (c.burning) return "Auto boost";
  if (controls[c.id].manual && c.shiftTime && c.perfect) return "Clean shift";
  if (c.rpm > 0.93 && controls[c.id].manual && c.gear < 6) return "Shift up";
  if (c.understeer) return "Ease off";
  if (c.wet) return "Low grip";
  if (c.drifting) return c.slide > 1.08 ? "Release now" : c.slide >= 0.32 ? "Drift ready" : "Sliding";
  if (c.bank) return "Drift banked";
  if (c.pass) return "Clean pass +15";
  if (c.slip) return "Drafting";
  if (race.deadline < Infinity) return Math.ceil(race.deadline - time) + "s left";
  const bendAhead = bend(c.distance + Math.max(11, c.speed * 0.8));
  if (Math.abs(bendAhead) > 0.013) return bendAhead < 0 ? "‹  Tight left" : "Tight right  ›";
  return c.burst && !c.boost ? "Boost ready" : "";
}
function showHud(v, c) {
  // Only pulse on contact or boost onset, even if an effect lasts several frames.
  if (c.flash > 0 && !v.contact) padFeedback.vibrate(c.id, 48);
  else if (c.boost > 0 && !v.boosting) padFeedback.vibrate(c.id, [18, 32, 18]);
  v.contact = c.flash > 0;
  v.boosting = c.boost > 0;
  const { mode } = race;
  const trial = mode.id === "trial",
    out = mode.id === "out";
  const field = cars.filter((o) => !o.out);
  const pos = rank(c, cars);
  v.place.innerHTML = trial
    ? "P" + (c.id + 1) + " · " + (c.bestLap ? clock(c.bestLap) : "Set a lap")
    : "<b>" + pos + "</b> / " + (c.out ? 6 : field.length) + (players > 1 ? " · P" + (c.id + 1) : "");
  v.lap.innerHTML = out
    ? "Cut in <b>" + Math.ceil(race.cut - Math.max(0, time)) + "</b>s"
    : "Lap <b>" +
      Math.min(mode.laps, 1 + c.lapTimes.length) +
      "</b> / " +
      mode.laps +
      "<small>" +
      clock(Math.max(0, trial ? (c.finish ? c.bestLap : time - c.lapStart) : c.finish || time)) +
      "</small>";
  v.speed.innerHTML =
    '<span class="gear">' +
    (controls[c.id].manual ? "M " : "AUTO ") +
    c.gear +
    "</span> <b>" +
    Math.round(c.speed * 3.6) +
    '</b> km/h<div class="rev"></div>';
  v.speed.style.setProperty("--rpm", 100 * c.rpm + "%");
  v.speed.style.setProperty("--band", c.rpm > 0.96 ? "#ff6543" : c.rpm > 0.83 ? "#99ffbd" : "white");
  v.div.classList.toggle("nitro", c.burning);
  v.fill.style.width = c.charge + "%";
  v.status.textContent = guidance(c);
  v.div.classList.toggle("danger", out && !c.out && pos === field.length);
  const target = field.find((o) => rank(o, cars) === (pos === 1 ? 2 : pos - 1));
  v.gap.textContent =
    c.out || time <= 0
      ? ""
      : trial
        ? c.personal.length
          ? "Target  " + clock(c.personal[3])
          : "Four sectors"
        : out && pos === field.length
          ? "At risk"
          : target
            ? Math.round(Math.abs(target.distance - c.distance)) + (pos === 1 ? " m lead" : " m ahead")
            : "";
  v.div.classList.toggle("hit", c.flash > 0);
  v.div.classList.toggle("boosting", c.boost > 0);
  v.status.classList.toggle("running", time >= 0.8 && !c.finish);
  v.dots.forEach((dot, i) => {
    dot.style.display = !cars[i] || cars[i].out || (trial && i !== c.id) ? "none" : "";
    const p = models[i].position;
    dot.setAttribute("cx", p.x);
    dot.setAttribute("cy", p.z);
  });
}
function render(delta) {
  updateProbe();
  sky.userData.waveTime.value += delta;
  const controls = Array.from({ length: players }, (_, i) => input(i));
  if (phase === "race" && !paused) drive(time, cars, controls);
  models.forEach((m, i) => {
    m.visible = !!cars[i] && !cars[i].out;
  });
  const braking = cars.map(c => c.braking || false);
  for (const c of cars) {
    const model = models[c.id],
      { p, dir } = track(c.distance, c.lane, 0.027);
    model.position.copy(p);
    model.rotation.set(Math.asin(dir.y), Math.atan2(-dir.x, -dir.z) - c.heading, -c.yaw * 0.037, "YXZ");
    model.userData.drive(c.distance, c.wheel / 0.27, braking[c.id]);
    model.userData.jets.visible = c.boost > 0;
  }
  sky.userData.updateCars(models, braking);
  updateSpray(
    cars.filter((c) => !c.out),
    models,
    delta,
    phase === "race" ? time : 0,
    braking,
  );
  const race = phase === "race",
    split = race && players === 2,
    vertical = innerWidth <= 580;
  const w = innerWidth / (split && !vertical ? 2 : 1),
    h = innerHeight / (split && vertical ? 2 : 1);
  renderer.setScissorTest(split);
  for (let i = 0; i < (split ? 2 : 1); i++) {
    const v = views[i],
      camera = v.camera,
      c = cars[i].out && split ? cars[1 - i] : cars[i];
    const { p, dir, right } = track(c.distance, c.lane);
    // Trail the car slightly around corners so the player can see the next apex.
    const ahead = track(c.distance + 12, c.lane);
    const turn = ahead.dir.dot(right);
    const boost = race ? c.boost : 0;
    v.chase ??= 0;
    v.chase += ((race ? c.heading * 0.38 + c.travel * 0.62 : 0) - v.chase) * Math.min(1, delta * 6);
    const dist = race ? 7.28 + boost * 0.27 : 6.29;
    camera.position
      .copy(p)
      .addScaledVector(dir, -dist)
      .addScaledVector(right, race ? -v.chase * 4.6 - turn * 0.81 : -3.39);
    camera.position.y += race ? 2.56 - 0.002 * c.speed : 1.28;
    const target = p
      .clone()
      .addScaledVector(dir, race ? 8 : 2)
      .addScaledVector(right, race ? turn * 3.1 + v.chase * 4.4 : -0.6);
    target.y += race ? 0.97 : 1.19;
    camera.lookAt(target);
    if (race) camera.rotateZ(-turn * 0.075 - c.steer * 0.022);
    camera.aspect = w / h;
    camera.fov +=
      ((race ? (48 + c.speed * 0.14 + boost * 3) : 50) +
        Math.max(0, 1 - w / h) * 32 -
        camera.fov) *
      Math.min(1, delta * 7);
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    const x = vertical ? 0 : i * w,
      y = vertical && split ? (1 - i) * h : 0;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    if (race && split && selection === 2) {
      models.forEach((m, j) => (m.visible = j === i));
      sky.userData.updateCars(models, braking);
    }
    renderer.render(scene, camera);
    if (race) showHud(v, cars[i]);
  }
}
let previous = performance.now(),
  debt = 0;
function frame(now) {
  const elapsed = Math.min((now - previous) / 1000, 0.2);
  previous = now;
  // Keep the DOM instruments sharp if the GPU needs a smaller drawing buffer.
  slowFrames = elapsed > 0.044 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
  if (slowFrames > 36 && resolution > 0.59) {
    resolution = Math.max(0.59, resolution * 0.8);
    slowFrames = 0;
    resize();
  }
  if (paused) {
    requestAnimationFrame(frame);
    return;
  }
  debt += elapsed;
  while (debt >= dt) {
    advance();
    debt -= dt;
  }
  render(elapsed);
  requestAnimationFrame(frame);
}

// Do not run the countdown or draw the grid until all six cars are in place.
Promise.all(models.map((model) => model.userData.ready))
  .then(() => {
    previous = performance.now();
    requestAnimationFrame(frame);
  })
  .catch((error) => {
    console.error(error);
    phase = "menu";
    menu.hidden = false;
    record.textContent = "The car models did not load. Reload the track.";
    start.textContent = "Reload";
    start.onclick = () => location.reload();
  });
