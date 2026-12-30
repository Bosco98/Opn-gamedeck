import titles from "./list.json";
import { start, step, meter, rank, tolerance, distance } from "./rules.js";
import { view } from "./view.js";
import { connect } from "../runtime.js";
import { createMix } from "../../audio/mix.js";

const requested = new URL(location.href).searchParams.get("game");
const id = Object.hasOwn(titles, requested) ? requested : "ink",
  title = titles[id];
const $ = (s) => document.querySelector(s);
document.title = title.name;
document.body.style.setProperty("--accent", title.color);
$("small span").textContent = title.tag;
const mix = createMix(),
  wind = mix.layer(0.6, 0),
  motor = mix.layer(0, 0, [0, 1, 0.6, 0.4, 0.1]);
const neutral = () => ({ x: 0, z: 0, a: false, b: false, tap: false });
let g = start(id, 2),
  phase = "menu",
  pads = [neutral(), neutral()],
  dirty = true;
const pressed = new Set();
const draw = view(g);
// Only store a solo record on this device. Private browsing can block storage.
function record() {
  if (g.count !== 1 || !g.winner || g.riders[0].failed) return "";
  const p = g.riders[0],
    timed = ["gt", "kart", "jet", "ski", "isle"].includes(id);
  const value = timed
    ? Number((g.t + p.penalty).toFixed(2))
    : id === "wall"
      ? Math.floor(p.clock)
      : Math.floor(p.score);
  const key = "opendeck.arcade.best." + id;
  try {
    const previous = localStorage.getItem(key);
    const best = previous === null ? value : (timed ? Math.min : Math.max)(value, Number(previous));
    localStorage.setItem(key, String(best));
    return " · Best " + best + (timed || id === "wall" ? " s" : "");
  } catch {
    return "";
  }
}
const instructions = "A / Space · " + title.a + "     B / Shift · " + title.b;
function change(next) {
  phase = next;
  dirty = true;
  pressed.clear();
  pads = [neutral(), neutral()];
  document.body.dataset.phase = phase;
  $("main").hidden = phase === "play";
  $("#hud").hidden = phase !== "play";
  if (phase !== "play") {
    wind(0, 0);
    motor(0, 0);
    $("h1").textContent = phase === "menu" ? title.name : phase === "pause" ? "Paused" : g.winner;
    $("p").textContent =
      phase === "result" ? g.riders.slice(0, g.count).map(stats).join(" · ") + record() : title.goal;
    $("footer").textContent = "Arrows · Move     " + instructions + "\nP2 · WASD + F / G     P · Pause";
    const buttons = menu().actions.map(([text, fn]) => {
      const b = document.createElement("button");
      b.textContent = text;
      b.onclick = fn;
      return b;
    });
    $("#options").replaceChildren(...buttons);
  }
}
function run(n) {
  mix.unlock();
  g = start(id, n);
  carry = 0;
  change("play");
  $("#stats").replaceChildren(...Array.from({ length: n }, () => document.createElement("div")));
  $("#help").textContent = instructions;
  mix.hit(225, 560, 0.21, 0.1);
}
function pause() {
  if (phase === "play") change("pause");
  else if (phase === "pause") change("play");
}
function menu() {
  if (phase === "play") return null;
  if (phase === "menu")
    return {
      title: title.name,
      actions: [
        ["Solo", () => run(1)],
        ["Two players", () => run(2)],
      ],
    };
  return {
    title: phase === "pause" ? "Paused" : g.winner,
    actions: [
      ...(phase === "pause" ? [["Resume", pause]] : []),
      [phase === "pause" ? "Restart" : "Play again", () => run(g.count)],
      [
        "Main menu",
        () => {
          g = start(id, 2);
          change("menu");
        },
      ],
    ],
  };
}
function input(i, event, data = {}) {
  if (i < 0 || i > 1) return;
  if (event === "pause" || (event === "start" && phase === "play")) return pause();
  if (phase !== "play") {
    if (event === "start" || (event === "buttonDown" && data.button === "a")) menu().actions[0][1]();
    else if (event === "buttonDown" && data.button === "b") menu().actions.at(-1)[1]();
    return;
  }
  const p = pads[i];
  if (event === "move") {
    p.x = data.x;
    p.z = data.y;
  }
  if (["buttonDown", "buttonUp"].includes(event) && ["a", "b"].includes(data.button)) {
    const down = event === "buttonDown";
    if (data.button === "a" && down && !p.a) p.tap = true;
    p[data.button] = down;
  }
}
const remote = connect({
  game: id,
  profile: "classic",
  playing: () => phase === "play",
  menu,
  pause,
  onInput: input,
  onLeave(i) {
    pads[i] = neutral();
  },
});
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "KeyP") return pause();
  if (["Space", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code))
    e.preventDefault();
  if (phase !== "play") {
    if (e.code === "Digit2" && phase === "menu") run(2);
    else if (e.code === "Enter" || e.code === "Space") {
      if (e.target.tagName === "BUTTON" && e.target.closest("main")) e.target.click();
      else menu().actions[0][1]();
    }
    return;
  }
  pressed.add(e.code);
  if (e.code === "Space") pads[0].tap = true;
  if (e.code === "KeyF") pads[1].tap = true;
});
window.addEventListener("keyup", (e) => pressed.delete(e.code));
window.addEventListener("blur", () => {
  pads = [neutral(), neutral()];
  pressed.clear();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && phase === "play") pause();
});
$("#pause").onclick = pause;
const controls = [
  ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "ShiftLeft"],
  ["KeyA", "KeyD", "KeyW", "KeyS", "KeyF", "KeyG"],
];
function inputs(p, i) {
  const [l, r, u, d, a, b] = controls[i].map((v) => Number(pressed.has(v)));
  return {
    x: r - l || p.x,
    z: d - u || p.z,
    a: a || p.a,
    b: b || p.b || (!i && pressed.has("ShiftRight")),
    tap: p.tap,
  };
}
function guide(p) {
  if (g.winner) return "";
  if (id === "isle") {
    const next = g.seeds.filter((s) => !s.found).sort((a, b) => distance(a, p) - distance(b, p))[0] || {
      x: 0,
      z: 0,
    };
    return (
      " " + "→↘↓↙←↖↑↗"[(8 + Math.round((Math.atan2(next.z - p.z, next.x - p.x) * 4) / Math.PI)) % 8]
    );
  }
  const o = g.objects[p.next];
  if (!o || p.done) return "";
  const d = o.s - p.s;
  if (o.kind === "gap") return d < 13 ? " · Jump!" : d < 35 ? " · Gap ahead" : "";
  if (o.kind === "beam") return Math.abs(o.x - p.x) < 2.7 ? " · Shield!" : "";
  const dir = Math.abs(o.x - p.x) < 1 ? "•" : o.x < p.x ? "←" : "→";
  return "  " + dir;
}
function stats(p) {
  const prefix = g.count === 2 ? "P" + (p.i + 1) + "  " : "";
  const n = Math.floor(p.score);
  const progress = Math.min(100, Math.max(0, Math.floor((p.s / g.len) * 100))) + "%";
  if (g.winner) {
    if (id === "court" || id === "ink")
      return (
        prefix +
        n +
        (id === "court" ? " points" : " tiles") +
        (g.count === 1 ? " · CPU " + g.riders[1].score : "")
      );
    if (id === "isle") return prefix + n + " seeds · " + g.t.toFixed(2) + " s";
    if (id === "gt" || id === "jet" || id === "kart")
      return prefix + "#" + rank(g, p) + " · " + p.done.toFixed(2) + " s";
    if (id === "wall")
      return (
        prefix + (p.failed ? "Time expired" : p.clock.toFixed(1) + " s left") + " · " + n + " lanterns"
      );
  }
  let value = "";
  switch (id) {
    case "ink":
      value =
        n +
        " tiles · " +
        Math.max(0, Math.ceil(60 - g.t)) +
        " s · " +
        (p.cool ? "Burst " + Math.ceil(p.cool) : "Ready");
      break;
    case "court":
      value =
        n + " pts · " + (g.ball.owner === p.i ? (p.i ? "Attack left" : "Attack right") : "Defend");
      break;
    case "isle":
      value = g.seeds.every((s) => s.found)
        ? "Return to the tree"
        : g.seeds.filter((s) => s.found).length + " / 5 seeds";
      break;
    case "ski":
      value = n + " gates · " + ((p.done || g.t) + p.penalty).toFixed(1) + " s";
      break;
    case "wall":
      value = Math.ceil(p.clock) + " s · " + n + " lanterns";
      break;
    case "deck":
    case "bike":
      value = n + " pts" + (p.grinding ? " · Grind" : "");
      break;
    case "jet":
      value = "#" + rank(g, p) + " · " + Math.ceil(p.energy) + " energy";
      break;
    case "kart":
      value = "#" + rank(g, p) + (p.energy ? " · Pulse ready" : p.boost ? " · Turbo" : "");
      break;
    default:
      value =
        "#" +
        rank(g, p) +
        " · " +
        Math.round(p.speed * 3.6) +
        " km/h" +
        (p.turbo > g.t ? " · Apex" : p.boost ? " · Draft" : "");
  }
  return (
    prefix +
    value +
    (g.road ? " · " + (p.failed ? "Out" : p.done ? "Finish" : progress) : "") +
    guide(p)
  );
}
function ui() {
  $("#help").hidden = g.t > 5;
  const labels = $("#stats").children;
  for (let i = 0; i < g.count; i++) {
    const p = g.riders[i];
    labels[i].textContent = stats(p);
    if (id === "court" && p.held) {
      const radius = 100 * tolerance(p, g.riders[1 - i]);
      labels[i].innerHTML +=
        '<div style="background:linear-gradient(90deg,#333b ' +
        (80 - radius) +
        "%,#4ce991 " +
        (80 - radius) +
        "% " +
        (80 + radius) +
        "%,#333b " +
        (80 + radius) +
        '%);width:65%;height:12px"><div style="width:3px;height:100%;background:white;margin-left:' +
        meter(p) * 100 +
        '%"></div></div>';
    }
  }
  $("#notice").textContent =
    g.until > g.t
      ? g.message
      : id === "court" && g.count === 1
        ? "You " + g.riders[0].score + "  –  " + g.riders[1].score + " CPU"
        : id === "ink" && g.count === 1
          ? "Rival · " + g.riders[1].score
          : "";
}
let prev = performance.now(),
  carry = 0;
function frame(now) {
  const dt = Math.min(0.12, (now - prev) / 1000);
  prev = now;
  if (phase === "play") {
    carry += dt;
    while (carry >= 1 / 90) {
      step(g, pads.map(inputs), 1 / 90);
      for (const pad of pads) pad.tap = false;
      carry -= 1 / 90;
    }
    for (const [slot, type] of g.events.splice(0)) {
      if (slot < g.count) remote.vibrate(slot, type === "miss" ? 75 : 25);
      mix.hit(type === "miss" ? 230 : 530, type === "miss" ? 56 : 970, 0.17, 0.11, 0.18);
    }
    const v = g.riders[0].speed;
    if (g.road) wind(310 + v * 24, 0.001 * v);
    if (["kart", "gt", "jet"].includes(id)) motor(48 + v * 2.65, 0.038);
    ui();
    dirty = true;
    if (g.winner) change("result");
  }
  if (dirty) {
    draw(g, phase === "menu");
    dirty = false;
  }
  requestAnimationFrame(frame);
}
window.addEventListener("resize", () => (dirty = true));
change("menu");
requestAnimationFrame(frame);
