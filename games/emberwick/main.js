import { disturb } from "./surface.js";
import { Run, STEP, sections } from "./course.js";
import { draw, burst } from "./scene.js";
import { connect } from "../runtime.js";

const el = (s) => document.querySelector(s);
const keys = new Set(),
  connected = new Set();
const phones = [{}, {}];
// Preserve taps that begin and end between frames on a slow display.
const pending = [{}, {}];
const slots = () => [!connected.size || connected.has(0) || coop, coop || connected.has(1)];
function sync() {
  slots().forEach((live, i) => run.setSlot(i, live));
}
const run = new Run(effect);
let coop = false,
  sound,
  expires = 0;
let record = 0;
try {
  record = Number(localStorage.emberwickHigh) || 0;
} catch {}
function effect(event, p) {
  if (event === "dash") padFeedback.vibrate(p.slot, 18);
  if (event === "rescue") padFeedback.vibrate(p.slot, 75);
  if (event === "fire" || event === "won") padFeedback.vibrate(p.slot, [22, 45, 35]);
  const notices = { fire: "Beacon lit  +6 s", rescue: "Flame restored  −3 s" };
  if (notices[event]) {
    el("#message").textContent = notices[event];
    expires = run.time + 1.5;
  }
  if (event === "jump" || event === "land") disturb(p, event);
  else if (p) burst(p.x, p.y, event === "spark" ? 7 : 15, p.slot ? "#50e5ff" : "#ffab36");
  if (!sound || sound.state !== "running") return;
  const f = {
    fire: 760,
    rescue: 155,
    jump: 300,
    dash: 255,
    spark: 720 + (run.streak % 6) * 90,
    won: 880,
    lost: 100,
    start: 555,
    land: 88,
  }[event];
  const duration = event === "lost" || event === "won" ? 0.55 : 0.12;
  const osc = sound.createOscillator(),
    gain = sound.createGain(),
    now = sound.currentTime;
  osc.type = "triangle";
  osc.frequency.value = f;
  osc.frequency.exponentialRampToValueAtTime(
    f * (["lost", "dash", "rescue", "land"].includes(event) ? 0.35 : 1.6),
    now + duration,
  );
  gain.gain.value = 0.08;
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(sound.destination);
  osc.start();
  osc.stop(now + duration);
}
function start() {
  if (run.phase === "running") return;
  expires = 0;
  pending[0] = {};
  pending[1] = {};
  run.startRun(slots());
}
function input(i) {
  const pad = phones[i];
  const key = (one, two) => keys.has(i ? two : one);
  return {
    dx: Number(key("ArrowRight", "KeyD")) - Number(key("ArrowLeft", "KeyA")) || pad.dx || 0,
    jump: !!(pending[i].jump || key("Space", "KeyW") || key("ArrowUp", "KeyW") || pad.a || pad.up),
    boost: !!(
      pending[i].boost ||
      key("ShiftLeft", "KeyF") ||
      key("ShiftRight", "KeyF") ||
      key("KeyX", "KeyF") ||
      pad.b
    ),
  };
}
function unlock() {
  if (!window.AudioContext) return;
  sound ??= new AudioContext();
  if (sound.state === "suspended") sound.resume();
}
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  unlock();
  if (run.phase === "running") {
    if (["Space", "ArrowUp"].includes(e.code)) pending[0].jump = true;
    if (["ShiftLeft", "ShiftRight", "KeyX"].includes(e.code)) pending[0].boost = true;
    if (e.code === "KeyW") pending[1].jump = true;
    if (e.code === "KeyF") pending[1].boost = true;
  }
  keys.add(e.code);
  if (["Space", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code))
    e.preventDefault();
  if (e.code === "Space" || e.code === "Enter") start();
  if (e.code === "Digit2") {
    coop = !coop;
    sync();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());
el("button").onclick = () => {
  unlock();
  start();
};
const padFeedback = connect({
  profile: "classic",
  maxPlayers: 2,
  onJoin(i) {
    connected.add(i);
    sync();
  },
  onLeave(i) {
    phones[i] = {};
    connected.delete(i);
    pending[i] = {};
    sync();
  },
  onInput(i, event, data) {
    const pad = phones[i];
    if (run.phase === "running" && event === "buttonDown") {
      if (data.button === "a") pending[i].jump = true;
      if (data.button === "b") pending[i].boost = true;
    }
    if (event === "move") {
      pad.dx = data.x;
      pad.up = data.y < 0;
    }
    if (event === "buttonDown" || event === "buttonUp") pad[data.button] = event === "buttonDown";
    if (event === "start" || (event === "buttonDown" && data.button === "a")) start();
  },
});
function ui() {
  const live = run.phase === "running";
  el("section").hidden = live;
  el("header").hidden = !live;
  el("#message").hidden = !live || run.time >= expires;
  el("#coop").textContent =
    connected.size === 2
      ? "Two players"
      : run.players[1] && run.players[0]
        ? "P2 · A D move · W jump · F dash"
        : "2 · Add player";
  if (live) {
    el("#score").textContent =
      String(run.score).padStart(5, "0") + "  ×" + Math.min(4, 1 + Math.floor(run.streak / 6));
    el("#area").textContent = sections[run.checkpoint / 6];
    el("#fuel").textContent = Math.ceil(run.fuel) + " s";
    el("#bar").style.width = Math.min(100, (run.progress / run.goal) * 100) + "%";
  } else if (run.phase !== "ready") {
    if (run.score > record) {
      record = run.score;
      try {
        localStorage.emberwickHigh = String(record);
      } catch {}
    }
    el("h1").textContent = run.phase === "won" ? "Beacon lit" : "Flame out";
    el("p").textContent = run.count + " sparks  ·  " + run.score + " points  ·  Best " + record;
    el("button").textContent = "Play again with A or Space";
  }
}
let previous = performance.now(),
  carry = 0;
function frame(now) {
  const dt = Math.min(0.12, (now - previous) / 1000);
  previous = now;
  carry += dt;
  const inputs = [input(0), input(1)];
  if (carry >= STEP) {
    pending[0] = {};
    pending[1] = {};
  }
  while (carry >= STEP) {
    run.step(inputs);
    carry -= STEP;
  }
  draw(run, now / 1000, dt);
  ui();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
