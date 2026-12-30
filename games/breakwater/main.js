import { drills } from "./practice.js";
import { motion } from "./motion.js";
import * as T from "three";
import { connect } from "../runtime.js";
import { createMix } from "../../audio/mix.js";
import { events } from "./events.js";
import { coast } from "./coast.js";
import { sea } from "./surface.js";
import { particles } from "./particles.js";
import { sailplane } from "./flight.js";
const $ = (id) => document.getElementById(id);
const { unlock, hit } = createMix();
const renderer = new T.WebGLRenderer({
  canvas: $("world"),
  antialias: true,
  powerPreference: "high-performance",
});
renderer.toneMapping = T.ACESFilmicToneMapping;
const camera = new T.PerspectiveCamera(49, 1, 0.05, 600);
let scene,
  sky,
  water,
  cloud,
  step,
  model,
  phase = "menu",
  elapsed = 0,
  current = 0,
  message = 0,
  stick = 0;
const key = "breakwater.records.v1";
let best = {};
try {
  best = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
let lastMotion = -Infinity;
let lesson,
  offer = false;
const seen = new Set();
const practiceKey = (id) => "breakwater.practice.v1." + id;
function firstVisit(id) {
  if (!drills[id] || seen.has(id)) return false;
  try {
    return !localStorage.getItem(practiceKey(id));
  } catch {
    return true;
  }
}
function coach() {
  const list = drills[events[current].id];
  const complete = lesson.index === list.length;
  $("progress").textContent = complete
    ? "READY"
    : "PRACTICE  /  " + (lesson.index + 1) + " OF " + list.length;
  $("cue").textContent = complete ? "Practice complete. Start a fresh round." : list[lesson.index][1];
  $("skip").textContent = complete ? "Play" : "Skip";
  if (!complete) remote.send(0, "motion:coach", { cue: list[lesson.index][1] });
}
function startPractice() {
  if (lesson || !drills[events[current].id]) return;
  unlock();
  lesson = { index: 0, replay: 0 };
  offer = false;
  switchTo("play");
}
function endPractice() {
  if (!lesson || phase !== "play") return;
  const id = events[current].id;
  seen.add(id);
  try {
    localStorage.setItem(practiceKey(id), "1");
  } catch {}
  lesson = undefined;
  begin(true);
}
function learn(drill) {
  const list = drills[events[current].id];
  if (!drill || drill !== list[lesson.index]?.[0]) return;
  lesson.index++;
  hit(660, 880, 0.14, 0.075);
  remote.send(0, "motion:impact", {});
  if (lesson.index === list.length) {
    lesson.done = true;
    // Let the player see the result of the final movement.
    lesson.replay = 2.4;
    neutral();
    syncPhone();
  } else coach();
}
const input = {},
  keys = new Set();
function neutral() {
  keys.clear();
  Object.assign(input, {
    x: 0,
    y: 0,
    a: false,
    b: false,
    motion: false,
    pose: undefined,
    locked: false,
    flickMode: false,
    pedal: undefined,
    press: false,
    release: false,
    cancel: false,
    alt: false,
    swing: 0,
    sweep: 0,
    spin: 0,
  });
  stick = 0;
}
neutral();
function resize() {
  const aspect = innerWidth / innerHeight;
  camera.aspect = aspect;
  camera.fov = aspect < 1.28 ? Math.min(94, (49 * 1.28) / aspect) : 49;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, 1550 / innerWidth));
  renderer.setSize(innerWidth, innerHeight, false);
}
addEventListener("resize", resize);
resize();
function setup() {
  if (scene) {
    const freed = new Set();
    function dispose(item) {
      if (item && !freed.has(item)) {
        freed.add(item);
        item.dispose?.();
      }
    }
    scene.traverse((o) => {
      dispose(o.geometry);
      dispose(o.shadow);
      for (const m of [o.material].flat())
        if (m) {
          for (const value of Object.values(m)) if (value?.isTexture) dispose(value);
          for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) dispose(u.value);
          dispose(m);
        }
    });
  }
  scene = new T.Scene();
  sky = coast(scene, renderer);
  water = sea(scene);
  cloud = particles(scene);
  camera.zoom = 1;
  camera.up.set(0, 1, 0);
  resize();
  model = null;
  step = null;
}
let calibrating = false;
function calibration(step) {
  calibrating = Number.isInteger(step) && step >= 1 && step <= 6;
  neutral();
  input.cancel = true;
  $("calibration").hidden = !calibrating;
  if (!calibrating) return;
  $("calibration").dataset.step = String(step);
  $("calibrationText").textContent = [
    "",
    "Point at the center",
    "Point at the left edge",
    "Point at the top edge",
    "Return to the center",
    "Slide your phone right",
    "Bring your hand back",
  ][step];
  $("calibrationAction").textContent =
    step === 5
      ? "Keep the phone facing forward. Move it a hand’s width to the right."
      : step === 4 || step === 6
        ? "Tap Finish setup on your phone"
        : "Tap Set on your phone";
}
const actions = {
  archery: ["Draw", "Reset"],
  basketball: ["Shoot", "Bank"],
  canoe: ["Left", "Right"],
  flight: ["Dive", "Brake"],
  bowling: ["Roll", ""],
  golf: ["Swing", "Reset"],
  powerboat: ["Gas", "Brake"],
  fencing: ["Lunge", "Parry"],
  tennis: ["Return", "Corner"],
  disc: ["Throw", "Reset"],
  cycling: ["Gear / Pedal", "Sprint"],
  wakeboard: ["Spin", ""],
};
function syncPhone() {
  const sport = events[current];
  const [a, b] =
    phase === "play"
      ? actions[sport.id]
      : phase === "menu"
        ? ["Select", ""]
        : [phase === "ready" ? "Play" : phase === "pause" ? "Resume" : "Retry", "Events"];
  remote.send(0, "motion:labels", {
    title: phase === "menu" ? "Breakwater" : sport.title,
    a: phase === "play" && lesson?.done ? "Play" : a,
    b: phase === "play" && lesson?.done ? "" : b,
    playing: phase === "play" && !lesson?.done,
    pose: !!drills[sport.id],
    practice: phase === "ready" && !!drills[sport.id],
    practicing: phase === "play" && !!lesson && !lesson.done,
    ...motion[sport.id],
    lateral: !!motion[sport.id].lateral && phase !== "menu",
    flick: !!motion[sport.id].flick,
    hint:
      phase !== "play"
        ? "Hold securely. Use small wrist turns."
        : lesson?.done
          ? "Practice complete. Tap Play for a fresh round."
          : motion[sport.id].hint,
  });
  if (phase === "play" && lesson) coach();
}
function switchTo(p) {
  neutral();
  phase = p;
  if (p === "menu" || p === "ready") lesson = undefined;
  $("practice").hidden = p !== "ready" || !drills[events[current].id];
  $("coach").hidden = !lesson || p !== "play";
  input.practice = !!lesson;
  syncPhone();
  $("harbor").hidden = p !== "menu";
  $("panel").hidden = p === "menu" || p === "play";
  $("hud").hidden = p !== "play";
  $("note").textContent = "";
  message = 0;
}
const buttons = events.map(({ title, path }, i) => {
  const b = document.createElement("button");
  b.innerHTML =
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    path +
    '"/></svg>' +
    title +
    "<small></small>";
  b.onclick = () => {
    select(i);
    begin();
  };
  $("grid").append(b);
  return b;
});
function select(i) {
  current = (i + events.length) % events.length;
  buttons.forEach((b, j) => {
    b.classList.toggle("chosen", j === current);
    b.setAttribute("aria-pressed", String(j === current));
    b.lastChild.textContent = best[events[j].id] ?? "";
  });
  hit(390, 260, 0.07, 0.055);
}
function menu() {
  switchTo("menu");
  select(current);
  $("season").textContent = events.filter((e) => e.id in best).length + " / 12 events completed";
  setup();
  model = sailplane(scene);
}
function note(text, sound = "hit") {
  $("note").textContent = text;
  message = 1.08;
  if (sound === "bell") {
    hit(840, 1020, 0.2, 0.15);
    hit(1810, 1700, 0.22, 0.05);
  } else if (sound === "splash") hit(4200, 320, 0.34, 0.2, 1.1);
  else if (sound === "miss") hit(200, 64, 0.25, 0.17);
  else {
    hit(180, 68, 0.14, 0.26);
    hit(2300, 540, 0.08, 0.2, 2);
  }
  if (sound !== "miss") remote.send(0, "motion:impact", {});
  if (sound !== "miss") remote.vibrate(0, sound === "bell" ? [25, 40, 25] : 24);
}
function show(p, title, tip, record, button) {
  switchTo(p);
  $("kicker").textContent =
    events[current].title +
    "   /   " +
    (p === "ready" ? "HOW TO PLAY" : p === "pause" ? "TIME OUT" : "FINAL SCORE");
  $("title").textContent = title;
  $("tip").textContent = tip;
  $("record").textContent = record;
  $("start").textContent = button + "   ·   A";
  $("legend").hidden = p === "done";
}
function finish(score, detail) {
  if (phase !== "play") return;
  if (lesson) {
    lesson.retry = true;
    return;
  }
  const e = events[current],
    old = best[e.id];
  score = Math.round(score);
  best[e.id] = Math.max(old ?? 0, score);
  try {
    localStorage.setItem(key, JSON.stringify(best));
  } catch {}
  show(
    "done",
    score + " pts",
    detail,
    score > (old ?? 0) ? "New personal best" : "Best  /  " + best[e.id],
    "Retry",
  );
  hit(510, 790, 0.32, 0.16);
  remote.vibrate(0, [55, 60, 90]);
}
function begin(retry = false) {
  unlock();
  const e = events[current];
  offer = !retry && firstVisit(e.id);
  setup();
  $("event").textContent = e.title;
  show(
    "ready",
    e.title,
    e.tip,
    best[e.id] === undefined ? "First attempt" : "Personal best  /  " + best[e.id],
    "Play",
  );
  step = e.create({ scene, camera, fx: cloud.fx, note, finish });
  hud(step(0, input));
  if (retry) switchTo("play");
}
function pause() {
  const e = events[current];
  if (phase === "play") show("pause", e.title, e.tip, "Progress held", "Resume");
  else if (phase === "pause") switchTo("play");
}
function confirm() {
  unlock();
  if (phase === "menu") begin();
  else if (phase === "done") begin(true);
  else if (phase !== "play") switchTo("play");
}
$("practice").onclick = startPractice;
$("skip").onclick = endPractice;
$("start").onclick = confirm;
$("back").onclick = menu;
$("pause").onclick = pause;
function action(button, down) {
  if (button === "y" && down) {
    if (phase !== "menu") menu();
    return;
  }
  if (phase !== "play") {
    if (down && button === "a") confirm();
    else if (down && button === "b" && phase !== "menu") menu();
    return;
  }
  if (lesson?.done) {
    if (down && button === "a") endPractice();
    return;
  }
  if (button === "a") {
    if (down && !input.a) input.press = true;
    if (!down && input.a) input.release = true;
    input.a = down;
  }
  if (button === "b") {
    if (down && !input.b) input.alt = true;
    input.b = down;
  }
}
const dirs = {
  ArrowLeft: -1,
  KeyA: -1,
  ArrowRight: 1,
  KeyD: 1,
  KeyW: -4,
  ArrowUp: -4,
  ArrowDown: 4,
  KeyS: 4,
};
const buttonsByCode = { Space: "a", KeyJ: "a", ShiftLeft: "b", ShiftRight: "b", KeyK: "b", KeyY: "y" };
function keyboard(e) {
  const { code } = e,
    down = e.type === "keydown";
  if (calibrating) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (lesson && phase === "play" && code === "Enter") {
    e.preventDefault();
    if (down && !e.repeat) endPractice();
    return;
  }
  if (code === "Escape" && phase !== "menu") {
    e.preventDefault();
    if (down && !e.repeat) {
      if (phase === "play") pause();
      else menu();
    }
    return;
  }
  if (!(code in dirs || code in buttonsByCode || code === "Enter" || code === "KeyP")) return;
  e.preventDefault();
  if (e.repeat) return;
  if (down) unlock();
  if (code in dirs) {
    if (down && phase === "menu") {
      select(current + dirs[code]);
      return;
    }
    input.pose = undefined;
    input.motion = input.flickMode = input.locked = false;
    input.spin = input.swing = 0;
    if (down) keys.add(code);
    else keys.delete(code);
    input.x = input.y = 0;
    for (const k of keys)
      if (Math.abs(dirs[k]) === 1) input.x += dirs[k];
      else input.y += dirs[k] / 4;
    input.x = Math.sign(input.x);
    input.y = Math.sign(input.y);
  } else if (code in buttonsByCode) action(buttonsByCode[code], down);
  else if (down) {
    if (code === "KeyP" || phase === "play") pause();
    else confirm();
  }
}
addEventListener("keydown", keyboard);
addEventListener("keyup", keyboard);
addEventListener("blur", neutral);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && phase === "play") pause();
});
const remote = connect({
  game: "breakwater",
  profile: "motion",
  pause,
  menu() {
    if (calibrating) return null;
    if (phase === "play") return lesson?.done ? { title: "Practice complete", actions: [["Play", endPractice], ["Events", menu]] } : null;
    if (phase === "menu") return {
      title: "Breakwater · Choose a sport",
      actions: events.map((sport,i) => [sport.title, () => { select(i); begin(); }]),
    };
    const actions = [[phase === "pause" ? "Resume" : phase === "done" ? "Retry" : "Play", confirm]];
    if (phase === "ready" && drills[events[current].id]) actions.push(["Practice", startPractice]);
    if (phase === "pause" && lesson) actions.push(["Skip practice", () => {pause();endPractice();}]);
    if (phase === "pause" && !lesson) actions.push(["Restart", () => begin(true)]);
    actions.push(["Events", menu]);
    return { title: events[current].title, actions };
  },
  maxPlayers: 1,
  playing: () => phase === "play",
  onJoin: syncPhone,
  onLeave: () => calibration(0),
  onInput(i, event, data) {
    if (i !== 0) return;
    if (event === "calibration") {
      calibration(data.step);
      return;
    }
    if (calibrating) return;
    if (event === "practice") {
      if (data.skip) endPractice();
      else if (phase === "ready") startPractice();
      return;
    }
    if (event === "buttonUp" && data.cancelled) {
      if (data.button === "a") {
        input.a = input.press = input.release = false;
        input.cancel = true;
      }
      if (data.button === "b") input.b = input.alt = false;
      return;
    }
    if (event === "buttonDown") unlock();
    if (event === "buttonDown" || event === "buttonUp") action(data.button, event === "buttonDown");
    if (event === "pause") pause();
    if (event === "start") {
      if (phase === "play") pause();
      else confirm();
    }
    if (event === "move" || event === "motion") {
      const axis = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
      const x = axis(data.x),
        y = axis(data.y);
      if (phase === "menu") {
        if (event === "motion") return;
        const dir =
          Math.max(Math.abs(x), Math.abs(y)) > 0.52
            ? Math.abs(x) > Math.abs(y)
              ? Math.sign(x)
              : 4 * Math.sign(y)
            : 0;
        if (dir && !stick) select(current + dir);
        stick = dir;
        return;
      }
      if (phase !== "play" || keys.size || lesson?.done) return;
      // Preserve the aim bundled with a stroke until the next physics tick.
      if (event === "motion" && input.swing > 0 && !data.swing) return;
      const pose = event === "motion" && drills[events[current].id] && data.pose;
      const valid =
        pose &&
        ["roll", "yaw", "pitch", "up", "forward", "side", "seq"].every((k) => Number.isFinite(pose[k]));
      if (offer && valid) startPractice();
      offer = false;
      if (!valid && input.pose) {
        input.a = input.b = input.press = input.release = false;
        input.cancel = true;
      }
      input.pose = valid ? pose : undefined;
      input.x = x;
      input.y = y;
      input.motion = event === "motion";
      input.flickMode = input.motion && data.flickMode === true;
      input.locked = input.motion && data.locked === true;
      input.pedal = input.motion && Number.isFinite(data.pedal) ? axis(data.pedal) : undefined;
      input.spin = axis(data.spin);
      input.sweep = axis(data.sweep);
      if (input.motion) {
        lastMotion = performance.now();
        input.swing = motion[events[current].id].flick ? Math.max(input.swing, axis(data.swing)) : 0;
      } else input.swing = 0;
    }
  },
});
function hud(state) {
  if (!state) return;
  for (const name of ["score", "stat", "hint"]) {
    const value = String(state[name] ?? "");
    if ($(name).textContent !== value) $(name).textContent = value;
  }
  $("meter").hidden = !Number.isFinite(state.meter);
  $("fill").style.width = 100 * Math.min(1, Math.max(0, state.meter || 0)) + "%";
  $("target").hidden = !Number.isFinite(state.target);
  $("target").style.left = 100 * (state.target || 0) + "%";
}
let last = performance.now(),
  acc = 0;
function frame(now) {
  const delta = Math.max(0, Math.min(0.12, (now - last) / 1000));
  last = now;
  elapsed += delta;
  if (model) {
    const t = elapsed * 0.45;
    model.position.set(0, 6 + 0.45 * Math.sin(t), 0);
    model.rotation.set(0.04, 0.54 + 0.1 * Math.cos(t), -0.31 + 0.16 * Math.sin(t));
    camera.position.set(1.6, 7.9, 13);
    camera.lookAt(-3.7, 4, -1);
  }
  if (phase === "play" && !calibrating) {
    if (message > 0 && (message -= delta) <= 0) $("note").textContent = "";
    if (lesson?.done) lesson.replay -= delta;
    if (input.motion && now - lastMotion > 200) {
      input.spin = 0;
      if (input.pose) {
        input.pose = undefined;
        input.a = input.b = input.press = input.release = false;
        input.cancel = true;
        input.x = input.y = 0;
      }
    }
    if (lesson && !lesson.done && !input.pose) {
      $("hint").textContent = "Enable motion on your phone or skip practice";
      $("meter").hidden = true;
    } else acc += delta;
    let state;
    while (
      acc >= 1 / 120 &&
      phase === "play" &&
      (!lesson?.done || lesson.replay > 0) &&
      !lesson?.retry
    ) {
      state = step(1 / 120, input);
      if (lesson && !lesson.done) learn(state?.drill);
      cloud.update(1 / 120);
      acc -= 1 / 120;
      input.cancel = input.press = input.release = input.alt = false;
      input.swing = 0;
    }
    if (lesson?.retry && !lesson.done) {
      begin();
      startPractice();
    } else hud(state);
    if (lesson?.done && (lesson.replay <= 0 || lesson.retry)) acc = 0;
  } else acc = 0;
  sky(elapsed, camera);
  water(elapsed, camera);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
const requested = events.findIndex((e) => e.id === new URLSearchParams(location.search).get("sport"));
if (requested >= 0) {
  select(requested);
  begin();
} else menu();
requestAnimationFrame(frame);
