import * as T from "three";
import { connect } from "../runtime.js";
import { addMarkers } from "../art/markers.js";
import { scenery } from "./scenery.js";
import { tireSpray } from "./spray.js";
import { coupe } from "./car.js";
import { track, length, laps, grid, step, rank, clamp } from "./circuit.js";

const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
const scene = new T.Scene(),
  sky = scenery(scene);
// Use a small lighting probe to bound the cost of BRDF prefiltering on startup.
const probe = sky.userData.panorama;
function updateProbe() {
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
const markers = [];
for (let s = 0; s < length; s += 20) for (const side of [-1, 1]) markers.push(track(s, 6.86 * side).p);
addMarkers(scene, markers);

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
let best;
try {
  best = Number(localStorage.getItem("alta-best"));
} catch {}
function clock(t) {
  const ticks = Math.round(t * 100);
  return Math.floor(ticks / 6000) + ":" + ((ticks % 6000) / 100).toFixed(2).padStart(5, "0");
}
if (best) record.textContent = "Best   " + clock(best);

const mapPoints = Array.from({ length: 120 }, (_, i) => {
  const { p } = track((i * length) / 120);
  return p.x + "," + p.z;
}).join(" ");
const views = [0, 1].map((i) => {
  const div = document.createElement("div");
  div.className = "view";
  div.innerHTML =
    '<div class="place"></div><div class="lap"></div><svg viewBox="-230 -190 440 400" class="map"><polygon points="' +
    mapPoints +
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
    '</svg><div class="turbo">BOOST<div class="rail"><div class="fill"></div></div></div><div class="speed"></div><div class="status"></div>';
  document.querySelector("#hud").append(div);
  div.hidden = true;
  return {
    div,
    camera: new T.PerspectiveCamera(56, 1, 0.2, 1200),
    dots: div.querySelectorAll("circle"),
    ...Object.fromEntries(
      ["place", "lap", "fill", "speed", "status"].map((k) => [k, div.querySelector("." + k)]),
    ),
  };
});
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
const blank = () => ({ turn: 0, gas: 0, brake: 0, boost: false });
const controls = [blank(), blank()];
function input(slot) {
  if (slot === 0 && phones.has(1) && !phones.has(0) && !duo) return undefined;
  const k =
    slot === 0
      ? ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"]
      : ["KeyA", "KeyD", "KeyW", "KeyS", "ShiftLeft"];
  const p = controls[slot];
  return {
    turn: Number(keys.has(k[1])) - Number(keys.has(k[0])) || p.turn,
    gas: keys.has(k[2]) ? 1 : p.gas,
    brake: keys.has(k[3]) ? 1 : p.brake,
    boost: keys.has(k[4]) || p.boost,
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
let audio, osc, gain;
function enableSound() {
  if (!window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    osc = audio.createOscillator();
    osc.type = "triangle";
    gain = audio.createGain();
    gain.gain.value = 0;
    osc.connect(gain).connect(audio.destination);
    osc.start();
  }
  audio.resume().catch(() => {});
}
function begin() {
  if (phase === "race") return;
  cars = grid();
  players = duo || phones.has(1) ? 2 : 1;
  phase = "race";
  time = -2.25;
  menu.hidden = true;
  views.forEach(({ div }, i) => (div.hidden = i >= players));
}
start.onclick = () => {
  enableSound();
  begin();
};
window.addEventListener("keydown", (e) => {
  if (
    ![
      "Space",
      "Enter",
      "Digit2",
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
  keys.add(e.code);
  if (e.code === "Digit2" && phase !== "race") second.click();
  if (["Enter", "Space"].includes(e.code)) {
    enableSound();
    begin();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());
const padFeedback = connect({
  profile: "tilt",
  maxPlayers: 2,
  onJoin(slot) {
    phones.add(slot);
    updateSecond();
    if (slot === 1 && phase === "race") {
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
    if (event === "tilt") p.turn = clamp(Number(data.value) || 0, -1, 1);
    if (event === "trigger")
      p[data.side === "left" ? "brake" : "gas"] = clamp(Number(data.value) || 0, 0, 1);
    if (event === "buttonDown" && data.button === "a") {
      if (phase !== "race") begin();
      else p.boost = true;
    }
    if (event === "buttonUp" && data.button === "a") p.boost = false;
  },
});

function results() {
  phase = "results";
  menu.hidden = false;
  views.forEach((v) => (v.div.hidden = true));
  const people = cars.slice(0, players);
  const winner = people.find((c) => rank(c, cars) === 1);
  document.querySelector("h1").innerHTML = winner
    ? players === 1
      ? "Victory"
      : "P" + (winner.id + 1) + " wins"
    : "Race<br>complete";
  const times = people.filter((c) => c.finish).map((c) => c.finish);
  if (times.length && (!best || Math.min(...times) < best)) {
    best = Math.min(...times);
    try {
      localStorage.setItem("alta-best", best);
    } catch {}
  }
  record.textContent =
    people
      .map(
        (c) => "P" + (c.id + 1) + "   " + (c.finish ? "#" + rank(c, cars) + "  " + clock(c.finish) : "DNF"),
      )
      .join("    /    ") + (best ? "    ·    Best " + clock(best) : "");
  start.textContent = "RACE AGAIN   ›";
}
const dt = 1 / 120;
function advance() {
  if (phase !== "race") return;
  time += dt;
  if (time <= 0) return;
  step(
    cars,
    Array.from({ length: players }, (_, i) => input(i)),
    time,
    dt,
  );
  const first = Math.min(...cars.map((c) => c.finish || Infinity));
  if (cars.slice(0, players).every((c) => c.finish) || time > first + 18) results();
}
function showHud(v, c) {
  // Only pulse on contact or boost onset, even if an effect lasts several frames.
  if (c.flash > 0 && !v.contact) padFeedback.vibrate(c.id, 48);
  else if (c.boost > 0 && !v.boosting) padFeedback.vibrate(c.id, [18, 32, 18]);
  v.contact = c.flash > 0;
  v.boosting = c.boost > 0;
  const pos = rank(c, cars);
  v.place.innerHTML = "<b>" + pos + "</b> / 6" + (players > 1 ? " &nbsp; P" + (c.id + 1) : "");
  v.lap.innerHTML =
    "Lap <b>" +
    Math.min(laps, 1 + Math.floor(c.distance / length)) +
    "</b> / " +
    laps +
    "<small>" +
    clock(Math.max(0, time)) +
    "</small>";
  v.speed.innerHTML = "<b>" + Math.round(c.speed * 3.6) + "</b> km/h";
  v.fill.style.width = c.charge + "%";
  const remaining = Math.ceil(Math.min(...cars.map((o) => o.finish || Infinity)) + 18 - time);
  v.status.textContent =
    time <= 0
      ? Math.ceil(-time / 0.75)
      : time < 0.8
        ? "GO!"
        : c.finish
          ? "Finish   #" + pos
          : c.flash
            ? "Contact"
            : c.pass
              ? "Clean pass +15"
              : c.boost > 0
                ? "Boost"
                : c.slip
                  ? "Drafting"
                  : remaining < Infinity
                    ? remaining + "s left"
                    : "";
  v.div.classList.toggle("hit", c.flash > 0);
  v.div.classList.toggle("boosting", c.boost > 0);
  v.status.classList.toggle("running", time >= 0.8 && !c.finish);
  v.dots.forEach((dot, i) => {
    const p = models[i].position;
    dot.setAttribute("cx", p.x);
    dot.setAttribute("cy", p.z);
  });
}
function render(delta) {
  updateProbe();
  sky.userData.waveTime.value += delta;
  const braking = Array.from({ length: players }, (_, i) => input(i)?.brake);
  for (const c of cars) {
    const model = models[c.id],
      { p, dir } = track(c.distance, c.lane, 0.027);
    model.position.copy(p);
    model.rotation.set(Math.asin(dir.y), Math.atan2(-dir.x, -dir.z) - c.steer * 0.094, 0, "YXZ");
    model.userData.drive(c.distance, c.steer, braking[c.id]);
    model.userData.jets.visible = c.boost > 0;
  }
  sky.userData.updateCars(models,braking);
  updateSpray(cars, models, delta, phase === "race" ? time : 0, braking);
  const race = phase === "race",
    split = race && players === 2,
    vertical = innerWidth <= 580;
  const w = innerWidth / (split && !vertical ? 2 : 1),
    h = innerHeight / (split && vertical ? 2 : 1);
  renderer.setScissorTest(split);
  for (let i = 0; i < (split ? 2 : 1); i++) {
    const v = views[i],
      camera = v.camera,
      c = cars[i];
    const { p, dir, right } = track(c.distance, c.lane);
    // Trail the car slightly around corners so the player can see the next apex.
    const ahead = track(c.distance + 12, c.lane);
    const turn = ahead.dir.dot(right);
    const dist = race ? 6.98 : 6.29;
    camera.position
      .copy(p)
      .addScaledVector(dir, -dist)
      .addScaledVector(right, race ? -c.steer * 0.87 - turn * 0.81 : -3.39);
    camera.position.y += race ? 2.29 - 0.004 * c.speed : 1.28;
    const target = p
      .clone()
      .addScaledVector(dir, race ? 8 : 2)
      .addScaledVector(right, race ? turn * 3.1 : -0.6);
    target.y += race ? 0.97 : 1.19;
    camera.lookAt(target);
    if (race) camera.rotateZ(-turn * 0.075 - c.steer * 0.022);
    camera.aspect = w / h;
    camera.fov +=
      ((race ? (c.boost ? 61 : 47 + c.speed * 0.12) : 50) + Math.max(0, 1 - w / h) * 32 - camera.fov) *
      Math.min(1, delta * 7);
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    const x = vertical ? 0 : i * w,
      y = vertical && split ? (1 - i) * h : 0;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.render(scene, camera);
    if (race) showHud(v, c);
  }
  if (audio) {
    osc.frequency.setTargetAtTime(
      42 + (cars[0].speed % 19) * 3 + cars[0].speed * 1.6,
      audio.currentTime,
      0.04,
    );
    gain.gain.setTargetAtTime(race ? 0.026 : 0, audio.currentTime, 0.1);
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
