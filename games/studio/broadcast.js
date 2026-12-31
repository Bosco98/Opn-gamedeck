import * as T from "three";
import { peak, clamp, sign } from "./street.js";

import {
  colors as kitColors,
  clubColors,
  clubs,
  paper as ivory,
  ink,
} from "./palette.js";
const gold = "#ffc065";
const tau = Math.PI * 2;
// Project HUD anchors after the camera has moved, retaining world-space history
// so that the ball trail follows a pass during a pan.
export function broadcast(camera, players) {
  const canvas =
    document.querySelector("#broadcast") || document.createElement("canvas");
  canvas.id = "broadcast";
  canvas.setAttribute("aria-hidden", "true");
  if (!canvas.parentElement) document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const point = new T.Vector3();
  let w,
    h,
    unit,
    prior,
    hitTime = 0;
  const tail = [];
  const project = (p, y = p.y) => {
    point.set(p.x, y, p.z).project(camera);
    return [((point.x + 1) * w) / 2, ((1 - point.y) * h) / 2];
  };
  function stroke(x, y, x2, y2, width, color) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function text(str, x, y, size, fg = ivory, border = 0) {
    ctx.font = size * 1.1 + "px CourtType, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (border) {
      ctx.lineWidth = border;
      ctx.strokeStyle = ink;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = fg;
    ctx.fillText(str, x, y);
  }
  function plate(x, y, width, height, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - width / 2 + 5, y - height / 2);
    ctx.lineTo(x + width / 2, y - height / 2);
    ctx.lineTo(x + width / 2 - 5, y + height / 2);
    ctx.lineTo(x - width / 2, y + height / 2);
    ctx.closePath();
    ctx.fill();
  }
  function meter(p, s) {
    const [x, y] = project(p, p.body.position.y + 1.4);
    const dir = x < 105 ? 1 : x > w - 105 ? -1 : -sign(p.team);
    ctx.save();
    ctx.translate(x + dir * 44, y);
    ctx.scale(0.88 * dir, 0.88);
    const sweep = (a, b, color, width, r = 86) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(-64, 0, r, (a - 0.5) * 1.47, (b - 0.5) * 1.47);
      ctx.stroke();
    };
    sweep(0, 1, ink, 18);
    sweep(0, 1, "#c44549", 10);
    sweep(1 - peak - s.window, 1 - peak + s.window, "#a7ff5c", 13);
    const at = 1 - clamp(s.hold, 0, 1);
    sweep(at - 0.026, at + 0.026, ink, 27);
    sweep(at - 0.015, at + 0.015, ivory, 23);
    ctx.restore();
  }
  return (s, dt) => {
    const ratio = Math.min(devicePixelRatio, 2);
    if (
      canvas.width !== Math.round(innerWidth * ratio) ||
      canvas.height !== Math.round(innerHeight * ratio)
    ) {
      canvas.width = Math.round(innerWidth * ratio);
      canvas.height = Math.round(innerHeight * ratio);
    }
    unit = Math.min(canvas.height / 608, canvas.width / 780);
    w = canvas.width / unit;
    h = canvas.height / unit;
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = "round";
    const teamColors = s.football ? clubColors : kitColors;
    const color = teamColors[s.owner.team];
    const flight = s.flight;
    if (prior !== flight) {
      tail.length = 0;
      if (
        flight?.kind === "net" ||
        (s.message === "BLOCK" && flight?.kind === "loose")
      )
        hitTime = 0.33;
      prior = flight;
    }
    if (flight?.kind === "shot" || flight?.kind === "pass") {
      tail.push({ ...s.ball, time: s.time });
      while (tail[0].time < s.time - 0.15) tail.shift();
      for (let i = 1; i < tail.length; i++) {
        const f = i / tail.length;
        const a = project(tail[i - 1]),
          b = project(tail[i]);
        ctx.globalAlpha = f * 0.56;
        stroke(...a, ...b, f * 12, gold);
        stroke(...a, ...b, f * 3, ivory);
      }
      ctx.globalAlpha = 1;
    }
    if (flight?.kind === "loose") {
      // Keep the ball visible in a scrum without covering the feet.
      const [bx, by] = project(s.ball);
      const radius = Math.abs(by - project(s.ball, s.ball.y + 0.23)[1]) + 4;
      for (const angle of [0, Math.PI]) {
        ctx.beginPath();
        ctx.arc(bx, by, radius, angle - 0.79, angle + 0.79);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = gold;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    if (flight?.kind === "shot") {
      const [bx, by] = project(s.ball);
      const radius = Math.abs(by - project(s.ball, s.ball.y + 0.224)[1]);
      ctx.beginPath();
      ctx.arc(bx, by, radius + 1, 0, tau);
      ctx.strokeStyle = "#ffe598";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    if (hitTime > 0) {
      hitTime = Math.max(0, hitTime - dt);
      const [x, y] = project(flight?.start || s.ball),
        r = 1 - hitTime / 0.33;
      ctx.globalAlpha = 1 - r;
      for (let i = 0; i < 17; i++) {
        const a = (tau * i) / 17,
          dx = Math.cos(a),
          dy = Math.sin(a),
          d = 20 + r * (45 + (i % 3) * 13);
        stroke(
          x + dx * d,
          y + dy * d,
          x + dx * (d + 24),
          y + dy * (d + 24),
          i % 2 ? 3 : 6,
          i % 2 ? gold : ivory,
        );
      }
      ctx.globalAlpha = 1;
    }
    for (const p of s.roster) {
      const [x, y] = project(p, p.body.position.y + 2.53);
      const tint = teamColors[p.team],
        active = p.team < players && s.control[p.team] === p;
      if (!s.football && (p.spin || Math.hypot(p.vx, p.vz) > 5.2)) {
        for (let i = 0; i < 3; i++) {
          const height = 0.18 + i * 0.24,
            a = project(p, height),
            b = project(
              {
                x: p.x - p.vx * (0.14 + i * 0.037),
                z: p.z - p.vz * (0.14 + i * 0.037),
              },
              height,
            );
          ctx.globalAlpha = 0.58;
          stroke(...a, ...b, 2, tint);
        }
        ctx.globalAlpha = 1;
      }
      if (s.football && p.pressure > 0.08) {
        const size = Math.min(1, p.pressure / 0.39);
        const below = Math.min(h - 22, project(p, 0)[1] + 21);
        plate(x, below, 64, 17, "#081b42");
        text("TACKLE", x, below, 11, gold);
        stroke(x - 30, below + 9, x - 30 + 60 * size, below + 9, 3, gold);
      }
      if (s.football) {
        if (!active) continue;
        const px = clamp(x, 52, w - 52),
          py = clamp(y - 9, x < 370 ? 98 : 32, h - 36);
        ctx.fillStyle = "#081b42";
        ctx.fillRect(px - 42, py - 12, 84, 23);
        ctx.fillStyle = tint;
        ctx.fillRect(px - 42, py - 12, 27, 23);
        text("P" + (p.team + 1), px - 28, py, 14, "#081b42");
        text(p.profile.name, px + 13, py, 15);
        ctx.beginPath();
        ctx.moveTo(px - 7, py + 13);
        ctx.lineTo(px + 7, py + 13);
        ctx.lineTo(px, py + 21);
        ctx.fillStyle = tint;
        ctx.fill();
        if (p.cool > 0)
          stroke(
            px - 42,
            py - 14,
            px - 42 + 84 * clamp(p.cool, 0, 1),
            py - 14,
            3,
            tint,
          );
        if (p === s.owner && s.hold) {
          const left = px - 48;
          ctx.fillStyle = "#061636";
          ctx.fillRect(left - 3, py - 31, 102, 15);
          ctx.fillStyle = "#ed6932";
          ctx.fillRect(left, py - 28, 96, 9);
          ctx.fillStyle = "#60ff86";
          ctx.fillRect(
            left + (peak - s.window) * 96,
            py - 28,
            192 * s.window,
            9,
          );
          const mark = left + 96 * clamp(s.hold, 0, 1);
          stroke(mark, py - 31, mark, py - 16, 4, "#fff");
        }
        continue;
      }
      if ((!active && p !== s.owner) || (p === s.owner && (s.hold || p.follow)))
        continue;
      const px = clamp(x, 45, w - 45),
        py = clamp(y - 14, 70, h - 24);
      const title = (active ? "P" + (p.team + 1) + "  " : "") + p.profile.name;
      plate(px, py, 84, 23, ink);
      text(title, px, py + 1, 14, active ? ivory : tint);
      stroke(px - 38, py + 12, px + 35, py + 12, 3, tint);
      if (p.cool > 0)
        stroke(
          px + 35 - 73 * clamp(p.cool / 1.18, 0, 1),
          py + 12,
          px + 35,
          py + 12,
          3,
          "#525d55",
        );
    }
    if (s.hold && !s.football) meter(s.owner, s);
    const mid = w / 2;
    const clock = Math.ceil(s.clock);
    if (s.football) {
      const clockText = s.overtime
        ? "ET"
        : Math.floor(clock / 60) + ":" + String(clock % 60).padStart(2, "0");
      ctx.fillStyle = "#0a1940";
      ctx.fillRect(22, 21, 299, 39);
      for (const t of [0, 1]) {
        const x = 22 + t * 113;
        ctx.fillStyle = teamColors[t];
        ctx.fillRect(x, 21, 74, 39);
        text(clubs[t].toUpperCase(), x + 37, 41, 20, "#09132f");
        text(s.score[t], x + 94, 41, 22);
      }
      text(clockText, 284, 41, 18);
      if (!flight)
        stroke(
          22 + s.owner.team * 113,
          63,
          96 + s.owner.team * 113,
          63,
          3,
          teamColors[s.owner.team],
        );
    } else {
      for (const t of [0, 1]) {
        const k = t ? 1 : -1;
        const active = !s.tip && flight?.kind !== "loose" && s.owner.team === t;
        const x = mid + k * 118;
        plate(x, 35, 161, 44, ink);
        plate(mid + k * 161, 35, 83, 44, teamColors[t]);
        text(t ? "BLAZE" : "VOLT", mid + k * 161, 35, 20, ink);
        text(s.score[t], mid + k * 80, 35, 32);
        if (active) stroke(x - 68, 59, x + 68, 59, 3, teamColors[t]);
      }
      plate(mid, 35, 86, 44, ivory);
      text(clock, mid, 34, 27, clock <= 4 ? "#b82612" : ink);
      plate(mid, 65, 74, 18, ink);
      text("FIRST TO 11", mid, 65, 11, ivory);
    }
    if (s.tip) {
      const ready = Math.abs(s.time - 1.1) < 0.16;
      plate(mid, h - 36, players === 2 ? 355 : 277, 39, ink);
      text(
        players === 2
          ? "J  /  1  •  TAP AT THE PEAK    /    PAD A"
          : "J  /  A   •   TAP AT THE PEAK",
        mid,
        h - 36,
        19,
        ready ? "#acff52" : ivory,
      );
      return;
    }
    if (s.time > 1.25 && s.time < 4.5 && s.ttl <= 0 && !s.hold && !flight) {
      const hint = s.football
        ? s.owner.team === 0
          ? "HOLD SHOOT   /   RELEASE IN GREEN"
          : "SIDE + TACKLE   /   AIM POKE"
        : s.owner.team === 0
          ? "TRICK  +  SIDE   /   CROSSOVER"
          : "SIDE + STEAL   /   AIM POKE";
      plate(mid, h - 29, 228, 28, ink);
      text(hint, mid, h - 29, 14, ivory);
    }
    if (s.ttl > 0) {
      const title = s.message.toUpperCase();
      const width = Math.max(138, title.length * 12 + 28);
      const left = s.ball.x > 0,
        anchor = left ? width / 2 + 26 : w - width / 2 - 26;
      if (s.football) {
        const scored = s.flight?.kind === "net";
        const cx = scored ? mid : anchor;
        ctx.fillStyle = scored ? teamColors[s.flight.team] : "#091a43";
        ctx.fillRect(cx - width / 2, h - 64, width, 41);
        text(title, cx, h - 43, scored ? 26 : 19, scored ? "#091a43" : ivory);
        return;
      }
      plate(anchor, h - 38, width, 38, ink);
      plate(anchor, h - 18, width - 6, 3, color);
      text(title, anchor, h - 37, 21, ivory);
    }
  };
}
