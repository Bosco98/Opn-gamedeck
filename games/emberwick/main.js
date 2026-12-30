import { ambience, forest } from "./audio.js";
import { disturb } from "./surface.js";
import { STEP } from "./course.js";
import { Campaign } from "./campaign.js";
import { realms, chapters, passages, realmAt, total } from "./chapters.js";
import marn from "./portrait-marn.png";
import wick from "./portrait-wick.png";
import king from "./portrait-windking.png";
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
const run = new Campaign(effect);
let coop = false,
  expires = 0;
let paused = false;
function pause() {
  if (run.phase === "running") {
    paused = !paused;
    keys.clear();
    pending[0] = {};
    pending[1] = {};
    phones[0] = {};
    phones[1] = {};
  }
}
function effect(event, p) {
  if (event === "passage") {
    const news = [
      "Marn  ·  The ferry is home. A child found blue glass in the hull.",
      "Wick  ·  The glass shows a hidden path above the river.",
      "Marn  ·  The King has sent a patrol to the orchard.",
      "Wick  ·  I can hear the lanterns under the branches.",
      "Marn  ·  Follow the blue glass to the old waterwheel.",
      "Wick  ·  The wheel is turning again. Ride the lifts!",
      "Marn  ·  Cross the last ridge to Ashfield.",
    ][run.n];
    el("#message").textContent =
      news ||
      realms[run.world][0] + "  ·  " + run.chapter[0] + "  ·  Passage " + ((run.n % passages) + 2);
    expires = news ? 5 : 2;
    forest("fire", p, run.streak);
    padFeedback.vibrate(p.slot, [25, 40, 30]);
    return;
  }
  if (event === "dash") padFeedback.vibrate(p.slot, 18);
  if (event === "rescue") padFeedback.vibrate(p.slot, 75);
  if (event === "fire" || event === "won") padFeedback.vibrate(p.slot, [22, 45, 35]);
  const notices = {
    keeper: "Toll Keeper defeated  ·  Cross the bridge",
    free: "Lantern freed  ·  +4 s",
    hit: p?.combo === 2 ? "One more strike to finish the chain" : "Guard staggered",
    fire: "Lantern lit  +6 s",
    rescue: "Flame restored  −3 s",
    hurt: "Flame lost",
    crack: "Shattered",
  };
  if (notices[event]) {
    el("#message").textContent = notices[event];
    expires = run.time + 1.5;
  }
  if (event === "jump" || event === "land") disturb(p, event);
  else if (p) burst(p.x, p.y, event === "spark" ? 7 : 15, p.slot ? "#50e5ff" : "#ffab36");
  forest(event, p, run.streak);
  if (event === "free" || event === "hit") padFeedback.vibrate(p.slot, event === "free" ? 55 : 18);
}
function start() {
  if (paused) {
    pause();
    return;
  }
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
    attack: !!(pending[i].attack || key("KeyJ", "KeyH") || pad.y),
    flare: !!(pending[i].flare || key("KeyE", "KeyG") || pad.x),
    boost: !!(
      pending[i].boost ||
      key("ShiftLeft", "KeyF") ||
      key("ShiftRight", "KeyF") ||
      key("KeyX", "KeyF") ||
      pad.b
    ),
  };
}
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "KeyP") {
    pause();
    return;
  }
  if (paused && e.code !== "Enter" && e.code !== "Space") return;
  if (e.code === "KeyJ") pending[0].attack = true;
  if (e.code === "KeyH") pending[1].attack = true;
  if (e.code === "KeyE") pending[0].flare = true;
  if (e.code === "KeyG") pending[1].flare = true;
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
  start();
};
const padFeedback = connect({
  game: "platformer",
  playing: () => run.phase === "running" && !paused,
  profile: "classic",
  pause,
  menu() {
    if (run.phase === "running" && !paused) return null;
    const label = paused
      ? "Resume"
      : run.phase === "won"
        ? "New journey"
        : run.phase === "lost"
          ? "Retry"
          : run.save.n
            ? "Continue"
            : "Begin";
    const actions = [[label, start]];
    if (paused) {
      actions.push(
        [
          "Restart passage",
          () => {
            pause();
            run.startRun(slots());
          },
        ],
        [
          "Journey menu",
          () => {
            pause();
            run.phase = "ready";
            cardKey = "";
          },
        ],
      );
    }
    return {
      title: paused
        ? "Journey paused"
        : "Emberwick · " +
          chapters[Math.min(chapters.length - 1, Math.floor(run.save.n / passages))][0],
      actions,
    };
  },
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
    if (event === "pause") return pause();
    const pad = phones[i];
    if (event === "start" && run.phase === "running") {
      pause();
      return;
    }
    if (paused && event !== "start") return;
    if (run.phase === "running" && event === "buttonDown") {
      if (data.button === "y") pending[i].attack = true;
      if (data.button === "a") pending[i].jump = true;
      if (data.button === "b") pending[i].boost = true;
      if (data.button === "x") pending[i].flare = true;
    }
    if (event === "move") {
      pad.dx = data.x;
      pad.up = data.y < 0;
    }
    if (event === "buttonDown" || event === "buttonUp") pad[data.button] = event === "buttonDown";
    if (event === "start" || (event === "buttonDown" && data.button === "a")) start();
  },
});
let cardKey = "";
function ui() {
  const live = run.phase === "running" && !paused;
  el("section").hidden = live;
  el("header").hidden = !live;
  el("#message").hidden = !live || run.time >= expires || !!run.boss;
  el("#coop").textContent = run.players.every(Boolean) ? "P2 · A D / W / F / G / H" : "2 · Co-op";
  el("#moves").textContent =
    run.world > 0
      ? "Shift / B · Dash"
      : run.players.some((p) => p?.shieldTime)
        ? "Shield charging"
        : "E / X · Shield";
  if (live) {
    cardKey = "";
    el("#fuel").textContent =
      "◆".repeat(Math.max(0, run.hearts)) +
      "◇".repeat(Math.max(0, run.maxHearts - run.hearts)) +
      "   " +
      (run.boss ? "" : Math.ceil(run.fuel) + "s");
    el("#area").textContent = run.boss
      ? run.mission
      : run.chapter[0] + "  ·  " + ((run.n % passages) + 1) + " / " + passages;
    el("#score").textContent =
      run.world === 4
        ? "Flare " + Math.round(run.charge * 100) + "%"
        : String(run.score).padStart(5, "0");
    el("#bar").style.width =
      Math.min(
        100,
        (run.boss
          ? run.boss.stage === 2
            ? 1 - run.boss.t / 25
            : run.boss.stage === 1
              ? 1 - run.boss.round / 2
              : run.boss.hp / run.boss.max
          : run.progress / run.goal) * 100,
      ) + "%";
    el("#quest").textContent = run.boss ? "" : run.mission;
    return;
  }
  const key = [paused, run.phase, run.save.n, run.unsaved].join("-");
  if (key === cardKey) return;
  cardKey = key;
  const n = run.save.n,
    done = n === total,
    lost = run.phase === "lost",
    index = Math.min(chapters.length - 1, Math.floor(n / passages));
  const [title, who, line] = chapters[index],
    world = realmAt(index * passages);
  const unlock = world && n % (10 * passages) === 0 && !lost && !paused;
  const head = done
    ? "A candle in every window"
    : paused
      ? "Journey paused"
      : lost
        ? "Flame out"
        : n === 0
          ? "Emberwick"
          : title;
  const speaker = done ? "Marn" : who;
  el("#portrait").src = { Marn: marn, Wick: wick, "Wind King": king }[speaker];
  el("#chapter").textContent = done
    ? "Dawn  /  Five beacons lit"
    : realms[world][0] + "  /  Chapter " + (index + 1) + " of " + chapters.length;
  el("h1").textContent = head;
  el("#by").textContent = speaker;
  el("p").textContent = done
    ? "One by one the lanterns came back. The King rests on his spire. And that little flicker on the hill? Still burning, small and steady."
    : line;
  const ability = world === 4 ? "Solar Flare" : "Jar Shield";
  el("#power").textContent = run.unsaved
    ? "Storage unavailable · Progress lasts until you close the game"
    : done
      ? run.score + " points  ·  " + run.save.shards + " glass shards"
      : unlock
        ? realms[world - 1].slice(2).join("  ·  ")
        : paused
          ? "E / X · " + ability + "     /     " + run.seals + " seals · Every 100 adds a boss heart"
          : run.save.arena
            ? realms[world][1] + "  ·  Arena saved"
            : n
              ? "Passage " +
                ((n % passages) + 1) +
                " / " +
                passages +
                "    ·    " +
                run.save.shards +
                " shards    ·    " +
                run.seals +
                " seals"
              : "Hold J / Y for a three-hit attack   ·   E / X to block";
  el("button").textContent =
    (done
      ? "New journey"
      : paused
        ? "Resume"
        : lost
          ? run.save.arena
            ? "Retry battle"
            : "Retry passage"
          : n
            ? "Continue"
            : "Begin") + "   /   A or Space";
}
let previous = performance.now(),
  carry = 0;
function frame(now) {
  const dt = Math.min(0.12, (now - previous) / 1000);
  previous = now;
  if (!paused) carry += dt;
  const inputs = [input(0), input(1)];
  if (carry >= STEP) {
    pending[0] = {};
    pending[1] = {};
    phones[0] = {};
    phones[1] = {};
  }
  while (carry >= STEP) {
    run.step(inputs);
    carry -= STEP;
  }
  if (!paused && run.phase === "running") ambience(run.time, run.fuel);
  draw(run, now / 1000, dt);
  ui();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
