import { boardwalks } from "./rushDeck.js";
import { bank } from "./rushRide.js";
import * as T from "three";
import { rushBike } from "./rushBike.js";
import { rushLandscape } from "./rushLandscape.js";
import { rushTrail } from "./rushTrail.js";
import {
  rider,
  ride,
  rival,
  trail,
  length,
  lines,
  cy,
  potential,
} from "./rushRide.js";
import { dust } from "./dust.js";
import { wear } from "./wear.js";
import "./rush.css";

export const settings = { mode: "downhill", level: 0, heat: null };
export const levels = ["Club", "Expert", "Pro"];
export function rush({
  scene,
  camera,
  bar,
  players,
  end,
  inputs,
  fx,
  roadSound,
}) {
  const land = rushLandscape(scene, trail);
  const ring = new T.TorusGeometry(1.32, 0.086, 8, 40);
  const gold = new T.MeshStandardMaterial({
    color: 0xffbb14,
    emissive: 0x9a4904,
    roughness: 0.35,
    metalness: 0.27,
  });
  const hoops = [];
  for (const line of lines)
    for (const j of line.jumps) {
      const hoop = new T.Mesh(ring, gold);
      hoop.position.set(
        line.cx(j.s + 11) + j.x,
        cy(j.s + 11) + j.h + 3.95,
        -j.s - 11,
      );
      hoops.push({ hoop, s: j.s + 11 });
      scene.add(hoop);
    }

  const bikes = [0, 1].map((i) => {
    const lane = settings.heat ? 1 - i : i,
      line = lines[lane],
      course = rushTrail(scene, line);
    boardwalks(scene, line.cx);
    const env = { scene, game: "timber", ...line, finish: length };
    const cloud = dust(env),
      tracks = wear({ ...env, cy: (s) => cy(s) + 0.025 });
    const bike = rushBike(i);
    const pivot = new T.Group();
    pivot.add(bike.root);
    bike.root.position.y = -0.86;
    scene.add(pivot);
    return {
      ...rider(lane, settings.mode),
      score: settings.heat?.[i] ?? 0,
      course,
      cloud,
      tracks,
      root: pivot,
      pose: bike.pose,
      follow: 0,
    };
  });
  bar.innerHTML = Array.from(
    { length: players },
    () =>
      '<article><div class="rank"></div><div class="clock"></div><div class="call"></div><div class="pace"></div><div class="gap"></div><div class="combo"></div><div class="risk"></div><div class="run"></div><meter max="' +
      length +
      '"></meter></article>',
  ).join("");
  const hud = [...bar.children].map((el) => [...el.children]);
  let t = -2.4,
    grit = 0,
    done = false;
  function view(i) {
    const p = bikes[i],
      s = p.s;
    const { cx } = p.line;
    for (const item of hoops)
      item.hoop.visible = item.s > s && item.s < s + 165;
    land(s, t);
    bikes.forEach((q) => q.course(s, t));
    const lead = 5.35 - Math.min(0.65, p.follow * 0.18);
    const lift = Math.min(1, p.follow * 0.5);

    camera.position.set(
      cx(s - lead) + p.x * 0.94 + lift * (-p.line.side * 2.5),
      cy(s) + 2.58 + p.follow * 0.94,
      -s + lead,
    );
    camera.lookAt(
      cx(s + 7) + p.x * 0.8 + lift * p.line.side * 1.38,
      cy(s + 7) + 1.49 + p.follow * 0.65 + lift * 0.5,
      -s - 7,
    );
    camera.fov = 59 + p.v * 0.18 + (players === 2 ? 4 : 0) - lift * 8;
    camera.far = 900;
    camera.updateProjectionMatrix();
  }
  function step(dt) {
    if (done) return;
    const last = t;
    t += dt;
    if (t < 0.1 && Math.ceil(-t) !== Math.ceil(-last)) fx(t >= 0 ? 1040 : 620);
    for (const [i, p] of bikes.entries()) {
      const before = p.landing,
        score = p.score,
        hit = p.crash;
      const n = Math.ceil(dt * 120);
      for (let k = 0; k < n; k++) {
        const time = last + ((k + 1) * dt) / n;
        if (time <= 0) continue;
        const input = i < players ? inputs[i] : rival(p, settings.level);
        ride(
          p,
          k && i < players ? { ...input, press: {} } : input,
          dt / n,
          time,
        );
      }
      if (i < players) {
        if (p.crash > hit) roadSound("grit", 1);
        if (p.landing > before) roadSound("land", 0.82);
        if (p.score > score) fx(870, 0.22);
      }
      const s = p.s,
        { cx } = p.line;
      p.follow += (p.h - p.follow) * (1 - Math.exp(-dt * 8));
      const pitch =
        Math.atan((cy(s + 1) - cy(s - 1)) / 2) +
        (p.ramp
          ? Math.atan(
              ((1.5 * p.ramp.h) / p.ramp.len) *
                Math.sqrt(Math.max(0, 1 + (s - p.ramp.s) / p.ramp.len)),
            )
          : p.air
            ? p.vy * 0.045
            : 0);
      p.root.position.set(cx(s) + p.x, cy(s) + bank(p.x, s) + p.h + 0.89, -s);
      p.root.rotation.set(
        pitch + p.spin,
        -Math.atan((cx(s + 1) - cx(s - 1)) * 0.5) - p.turn * 0.28 + p.yaw,
        p.roll - 0.35 * p.turn + 0.24 * Math.sin(32 * p.crash) * p.crash,
        "YXZ",
      );
      p.pose(p.finish ? { ...p, v: 0, gas: false } : p, t);
    }
    if (dt > 0 && t > 0) {
      for (const p of bikes) {
        p.cloud(dt, p.finish ? [] : [p]);
        if (!p.finish) p.tracks(dt, [p]);
      }
      if ((grit -= dt) < 0 && bikes[0].v > 5 && !bikes[0].h) {
        roadSound("grit", 0.065);
        grit = 0.13;
      }
    }
    const [a, b] = bikes;
    const points = settings.mode !== "downhill";
    const delta =
      points && a.score !== b.score
        ? a.score - b.score
        : a.finish && b.finish
          ? b.finish - a.finish
          : a.s - b.s;
    const first = delta >= 0 ? 0 : 1;

    for (const [i, h] of hud.entries()) {
      const p = bikes[i],
        j = p.line.jumps[p.next];
      h[0].textContent =
        (delta === 0 ? "Even" : first === i ? "1st" : "2nd") +
        "  /  " +
        (points ? p.score + " PTS" : Math.round(Math.abs(a.s - b.s)) + " m");
      h[1].textContent = points
        ? (i ? "P1" : players === 1 ? "CPU" : "P2") + "  " + bikes[1 - i].score
        : (p.finish || Math.max(0, t)).toFixed(2) + " s";
      h[2].classList.toggle("count", t <= 0);
      h[2].textContent =
        t <= 0
          ? Math.ceil(-t)
          : p.finish
            ? "Finished"
            : t < 0.8
              ? "Go!"
              : [p.trick, p.style].filter(Boolean).join(" + ") ||
                (p.ttl
                  ? p.notice
                  : p.air
                    ? p.pending
                      ? ""
                      : "Flip  /  Style"
                    : j && j.s - p.s < 32
                      ? "Jump   " + Math.ceil(j.s - p.s) + " m"
                      : "");
      h[3].textContent = p.finish
        ? p.finish.toFixed(2) + " s"
        : Math.round(p.v * 3.6) + " km/h";
      h[4].textContent = points
        ? Math.round(p.s) + " / " + length + " m"
        : p.score + " pts";
      h[5].textContent = p.pending
        ? "Land +" + potential(p)
        : p.ramp
          ? p.load
            ? "Load " + Math.round(p.load * 100) + "%"
            : "Hold jump"
          : p.chain
            ? "×" +
              (1 + 0.25 * (p.chain - 1)).toFixed(2) +
              "  /  " +
              p.chainTime.toFixed(1) +
              " s"
            : "";
      h[6].textContent =
        settings.mode === "vault"
          ? p.pot + " pot · Brake to bank"
          : p.chain && p.pending
            ? "×" +
              (1 + 0.25 * (p.chain - 1)).toFixed(2) +
              " · " +
              p.chainTime.toFixed(1) +
              " s"
            : "";
      h[7].textContent =
        settings.mode === "cup"
          ? "Heat " + (settings.heat ? 2 : 1) + " / 2"
          : "";
      h[8].value = p.s;
    }
    view(0);
    if (
      (a.finish || b.finish) &&
      (!points ||
        (a.finish && b.finish) ||
        t > Math.max(a.finish, b.finish) + 10)
    ) {
      done = true;
      const halftime = settings.mode === "cup" && !settings.heat;
      const title =
        players === 1
          ? first
            ? "Rival wins"
            : "Victory"
          : "Player " + (first + 1) + " wins";
      end(
        halftime ? "Swap trails" : delta === 0 ? "Tie" : title,
        bikes
          .map(
            (p, i) =>
              (i && players === 1 ? "CPU" : "P" + (i + 1)) +
              "   " +
              (p.finish ? p.finish.toFixed(2) + " s" : Math.floor(p.s) + " m") +
              "   ·   " +
              p.score +
              " pts",
          )
          .join("    /    "),
        halftime ? bikes.map((p) => p.score) : null,
      );
    }
  }
  step.view = view;
  step.preview = (_, now) => {
    land(0, now);
    bikes.forEach((p) => p.course(0, now));
    const center = lines[0].cx(0);
    camera.position.set(
      center - 1.62 + 0.2 * Math.sin(now * 0.45),
      cy(0) + 1.05,
      -3.05,
    );
    camera.lookAt(center + 1.25, cy(0) + 0.92, 0);
    camera.fov = 40;
    camera.updateProjectionMatrix();
  };
  return step;
}
