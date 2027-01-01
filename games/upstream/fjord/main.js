import { eventState, judge, medal, gold, lift } from "./crown.ts";
import { createCourse } from "./src/rush/course.js";
import { createRace, stepRace } from "./src/rush/race.js";
import { KPH } from "./src/physics.js";
import { makeScene } from "./scene.js";

const course = createCourse(15),
  draw = makeScene(course);
const gates = course.sections.filter((g) => g.kind === "gate");
let crown = false,
  cards = [];
const main = document.querySelector("main"),
  hud = document.querySelector("#hud");
const keys = new Set(),
  jumps = new Set();
const players = [
  { id: 1, color: "#ff623a", name: "P1" },
  { id: 2, color: "#00dfd0", name: "P2" },
];
const split = [
  ["KeyA", "KeyD", "KeyW", "KeyS", "Space"],
  ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter"],
];
let state,
  race,
  count,
  elapsed = 0;
window.deckScreen = () => state;
function menu(screen, title, description, ...actions) {
  state = screen;
  dirty = true;
  keys.clear();
  jumps.clear();
  main.hidden = false;
  hud.hidden = true;
  main.innerHTML =
    "<b>Fjordrush &nbsp; / &nbsp; Alpine sprint</b><h1>" +
    title +
    "</h1><p></p>";
  main.querySelector("p").textContent = description;
  for (const [id, label, fn] of actions) {
    const button = document.createElement("button");
    button.id = id;
    button.textContent = label;
    button.onclick = fn;
    main.append(button);
  }
  main.querySelector("button").focus();
}
function home() {
  crown = false;
  race = createRace(course, [players[0]]);
  menu(
    "title",
    "Fjordrush",
    "Race to the fjord. Green gates boost speed.\nSteer and tilt with WASD or arrows. Jump with A, Space or P2 Enter.",
    ["solo", "Time trial", () => start(1)],
    ["duo", "Split screen", () => start(2)],
    ["crown", "Crown Run", choose],
  );
}
function choose() {
  crown = true;
  menu(
    "title",
    "Crown Run",
    "Take a gate for 75 points or aim for gold to chain up to 3×.\nLand one jump per sector for extra points. Earn gold at 1,000.",
    ["single", "Solo", () => start(1)],
    ["pair", "Two players", () => start(2)],
    back,
  );
}
let audio;
function resume() {
  if (window.AudioContext) {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  }
  state = "play";
  main.hidden = true;
  hud.hidden = false;
}
function start(n) {
  count = n;
  elapsed = 0;
  race = createRace(
    course,
    players
      .slice(0, n)
      .map((p, i) => ({ ...p, start: n === 1 ? 0 : (i ? 1 : -1) * 0.18 })),
  );
  cards = race.riders.map(() => eventState());
  hud.replaceChildren();
  for (const p of race.riders) {
    const el = document.createElement("section");
    el.style.setProperty("--color", p.color);
    el.innerHTML =
      "<article></article><output></output><meter max=1050></meter><aside></aside>";
    hud.append(el);
  }
  resume();
}
const back = ["home", "Main menu", home];
function pause() {
  menu(
    "pause",
    "Paused",
    [
      "Jump over orange bars with A, P1 Space or P2 Enter.",
      "Draft close behind a rival to reduce air resistance.",
      "Link turns and land jumps for style points.",
      crown
        ? "Aim for gold rings. The highest score wins."
        : "The fastest time wins.",
    ].join("\n"),
    ["resume", "Resume", resume],
    ["retry", "Restart", () => start(count)],
    back,
  );
}
function results() {
  const points = (r) => cards[r.id - 1].score;
  const sorted = [...race.riders].sort(
    (a, b) => (crown ? points(b) - points(a) : 0) || a.finish - b.finish,
  );
  const lines = sorted.map(
    (r) =>
      r.name +
      "   " +
      (r.finish / 1000).toFixed(2) +
      " s    ·    " +
      (crown
        ? points(r) + " pts  /  " + medal(points(r))
        : r.stats.style + " style"),
  );
  if (count === 1) {
    const key = "fjordrush.v2." + (crown ? "crown" : "time");
    const value = crown ? points(sorted[0]) : sorted[0].finish;
    try {
      const old = localStorage.getItem(key);
      if (old === null || (crown ? value > +old : value < +old)) {
        localStorage.setItem(key, String(value));
        lines.push(old === null ? "First run recorded" : "Personal best");
      } else
        lines.push(
          "Best  " + (crown ? old + " pts" : (+old / 1000).toFixed(2) + " s"),
        );
    } catch {}
  }
  menu(
    "results",
    count === 1 ? "Finish" : sorted[0].name + " wins",
    lines.join("\n"),
    ["retry", "Race again", () => start(count)],
    back,
  );
}
addEventListener("keydown", (e) => {
  const code = e.code;
  if (code === "Escape") {
    e.preventDefault();
    if (!e.repeat)
      state === "play"
        ? pause()
        : state === "pause"
          ? resume()
          : state === "results" && home();
  } else if (state !== "play") {
    if (!["ArrowUp", "ArrowDown", "Space", "Enter"].includes(code)) return;
    e.preventDefault();
    if (e.repeat) return;
    const buttons = [...main.querySelectorAll("button")],
      i = Math.max(0, buttons.indexOf(document.activeElement));
    if (code.startsWith("Arrow"))
      buttons[
        (i + (code === "ArrowUp" ? -1 : 1) + buttons.length) % buttons.length
      ].focus();
    else buttons[i].click();
  } else {
    keys.add(code);
    if (!e.repeat) jumps.add(code);
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  keys.clear();
  jumps.clear();
});
function tick() {
  const commands = new Map();
  for (const p of race.riders) {
    const [l, r, u, d, j] = split[p.id - 1];
    commands.set(p.id, {
      steer: keys.has(r) - keys.has(l),
      tilt: keys.has(d) - keys.has(u),
      jump: jumps.has(j),
    });
  }
  jumps.clear();
  const before = race.riders.map((r) => r.hopTick);
  stepRace(race, commands);
  race.riders.forEach((r, i) => lift(r, before[i]));
  if (crown)
    race.riders.forEach((p, i) => judge(cards[i], p, gates, race.time));
  if (race.riders.every((r) => r.finish !== null)) results();
}
// One filtered noise burst per event. Audio may be blocked until local input.
function cue(boost) {
  if (audio?.state !== "running") return;
  const t = audio.currentTime,
    duration = boost ? 0.48 : 0.34;
  const source = audio.createBufferSource();
  source.buffer = audio.createBuffer(
    1,
    Math.floor(duration * audio.sampleRate),
    audio.sampleRate,
  );
  const noise = source.buffer.getChannelData(0);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
  const filter = audio.createBiquadFilter(),
    level = audio.createGain();
  filter.type = boost ? "bandpass" : "lowpass";
  filter.frequency.setValueAtTime(boost ? 350 : 1250, t);
  filter.frequency.exponentialRampToValueAtTime(
    boost ? 3600 : 75,
    t + duration,
  );
  level.gain.setValueAtTime(0, t);
  level.gain.linearRampToValueAtTime(
    boost ? 0.26 : 0.48,
    t + (boost ? 0.16 : 0.01),
  );
  level.gain.exponentialRampToValueAtTime(0.001, t + duration);
  source.connect(filter).connect(level).connect(audio.destination);
  source.start();
}
function showHud(r, i) {
  const el = hud.children[i];
  const time = ((r.finish ?? race.time * 1000) / 1000).toFixed(2);
  const speed = Math.round(Math.hypot(r.v, r.vy, r.vx) * KPH);
  el.firstChild.innerHTML =
    r.name +
    " &nbsp; " +
    time +
    " s &nbsp; · &nbsp; " +
    Math.min(100, Math.floor((100 * r.s) / course.length)) +
    "%<br><strong>" +
    speed +
    "</strong> km/h &nbsp; · &nbsp; " +
    r.stats.style +
    " style";
  const c = cards[i];
  const g = course.sections.find((o) => o.s > r.s);
  const distance = g ? Math.ceil(g.s - r.s) : 0;
  const cueLabel = !g
    ? "To water"
    : g.kind === "gate"
      ? "Boost gate"
      : g.kind === "buoys"
        ? "Moving poles"
        : "Jump or dodge";
  const target =
    g && crown && g.kind === "gate" ? gold(g, gates.indexOf(g)) : g?.x;
  const dir =
    g && Math.abs(target - r.x) > 1.55 ? (target < r.x ? "← " : "→ ") : "";
  const label = el.querySelector("output");
  label.textContent =
    r.finish !== null
      ? ""
      : g && g.kind === "spinner" && distance < r.v * 0.67
        ? "Jump now"
        : (g?.kind === "gate" ? dir : "") +
          (crown && g?.kind === "gate" ? "Gold ring" : cueLabel) +
          "  " +
          (
            (g ? distance : Math.max(0, course.length - r.s)) / Math.max(1, r.v)
          ).toFixed(1) +
          " s";
  label.classList.toggle("warning", !!g && g.kind !== "gate" && distance < 50);
  el.querySelector("meter").value = r.s;
  if (crown)
    el.firstChild.innerHTML =
      r.name +
      "  /  " +
      c.crowns +
      " of 5<br><strong>" +
      c.score +
      "</strong> pts";
  const effect =
    r.finish !== null
      ? ""
      : r.fall
        ? "crash"
        : r.event?.kind === "gate"
          ? "boost"
          : "";
  if (el.dataset.effect !== effect) {
    el.dataset.effect = effect;
    if (effect) cue(effect === "boost");
  }
  el.lastChild.textContent =
    r.finish !== null
      ? "FINISHED"
      : r.fall
        ? "WIPEOUT"
        : r.event?.kind === "gate"
          ? crown && c.until > race.time
            ? c.notice
            : "BOOST"
          : crown && c.until > race.time
            ? c.notice
            : r.grind
              ? "RAIL"
              : r.draft
                ? "DRAFT"
                : "";
}
let last = performance.now(),
  dirty = true;
home();
draw.loading
  .then(() => (dirty = true))
  .catch((error) => console.warn("Using fallback daylight", error));
addEventListener("resize", () => {
  dirty = true;
});
function frame(t) {
  if (state === "play") {
    elapsed += Math.min(0.2, (t - last) / 1000);
    while (elapsed >= 1 / 60 && state === "play") {
      tick();
      elapsed -= 1 / 60;
    }
    race.riders.forEach(showHud);
  }
  last = t;
  if (state === "play" || dirty) draw(race, state === "title", crown);
  dirty = false;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
