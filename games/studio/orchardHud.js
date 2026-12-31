import { ribbon, routes } from "./festival.js";
import { position } from "./orchard.js";

export function routePreview(circuit) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "route-preview");
  svg.setAttribute("viewBox", "0 0 200 50");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", routes[circuit] + " circuit preview");
  const points = Array.from({ length: 181 }, (_, i) => [
    10 + i,
    25 - 0.57 * ribbon(circuit, (i * 792) / 180),
  ]);
  const d = "M" + points.join(" ");
  svg.innerHTML = `<path d="${d}" fill="none" stroke="#101531" stroke-width="10"/>
    <path d="${d}" fill="none" stroke="#53fafa" stroke-width="4"/>
    <circle cx="10" cy="${points[0][1]}" r="6" fill="#ffdd21" stroke="#101531" stroke-width="2"/>
    <g transform="translate(182 ${points[180][1] - 6})">
    <rect width="16" height="12" fill="white" stroke="#101531" stroke-width="2"/>
    <path d="M0 0h4v4H0zm8 0h4v4H8zM4 4h4v4H4zm8 0h4v4h-4zM0 8h4v4H0zm8 0h4v4H8z" fill="#101531"/></g>`;
  return svg;
}

// Search outwards from each track point. The player gets the first slot.
const slots = [];
for (let y = -4; y <= 4; y++)
  for (let x = -5; x <= 5; x++) slots.push([x * 18, y * 18]);
slots.sort(([x, y], [u, v]) => x * x + y * y - u * u - v * v);
const colors = [
  "#ff612b",
  "#ffa5bb",
  "#95dc48",
  "#b481ff",
  "#ffb132",
  "#5ab5ff",
  "#fff9ef",
  "#ffdc3d",
];
const verbs = { Pulse: "Zap", Vault: "Jump", Turbo: "Boost", Shield: "Block" };
const gadgets = {
  Pulse:
    '<circle cx="20" cy="20" r="16" fill="none" stroke="white" stroke-width="3"/><path d="M0 23h10l6-15 7 18 4-8h12" fill="none" stroke="#ffda49" stroke-width="5"/>',
  Turbo:
    '<path d="M21 2h14L23 16h11L9 39l7-16H6Z" fill="#ffda27" stroke="#fff" stroke-width="2"/>',
  Shield:
    '<path d="M20 3 35 8Q35 30 20 37Q5 30 5 8Z" fill="#68faff" stroke="white" stroke-width="3"/><path d="M20 9v21q9-6 9-18" fill="#137ad9"/>',
  Vault:
    '<path d="M5 29 20 15 35 29M5 17 20 3 35 17" fill="none" stroke="white" stroke-width="5"/><path d="M6 36h28" stroke="#ffda49" stroke-width="5"/>',
};
function pilot(id) {
  const ear =
    id === 1
      ? '<ellipse cx="13" cy="16" rx="6" ry="15" transform="rotate(-15 13 16)"/>'
      : [0, 3].includes(id)
        ? '<path d="M6 28 6 6Q7 2 22 18Z"/>'
        : id === 7
          ? ""
          : '<circle cx="12" cy="17" r="8"/>';
  return `<svg viewBox="0 0 52 52" fill="${colors[id]}" stroke="#161531" stroke-width="2.5">
    ${[1, -1].map((s) => `<g transform="translate(${s === 1 ? 0 : 52} 0) scale(${s} 1)" ${id === 6 ? 'fill="#161531"' : ""}>${ear}</g>`).join("")}
    <rect x="5" y="14" width="42" height="33" rx="16"/>
    <path d="M8 33q11-4 18 5 7-9 18-5Q40 46 26 46T8 33" fill="#fff4dd" stroke="none"/>
    <path d="M2 23h48" stroke-width="5"/>
    ${[16, 36]
      .map(
        (
          x,
        ) => `<g transform="translate(${x},${id === 2 ? 19 : 26})" stroke="none">
      <circle r="10" fill="#ffd43b" stroke="#231e44" stroke-width="2"/>
      <circle r="7.5" fill="#fffbdc"/>
      <ellipse rx="4" ry="6" fill="#231e44"/>
      <circle cx="-1.5" cy="-2.5" r="1.75" fill="white"/>
    </g>`,
      )
      .join("")}
    <path d="M21 40q5 5 10 0" stroke-linecap="round" fill="none" stroke-width="1.6"/>
    <path d="M22 36h8l-4 3z" fill="${id === 7 ? "orange" : "#161531"}"/></svg>`;
}
function display(node, value) {
  if (node.textContent !== String(value)) node.textContent = value;
}
function clock(seconds) {
  const t = Math.max(0, Math.floor(seconds * 100));
  const pad = (n) => String(n).padStart(2, "0");
  return (
    Math.floor(t / 6000) +
    ":" +
    pad(Math.floor(t / 100) % 60) +
    "." +
    pad(t % 100)
  );
}

// Each viewport follows its own lap clock, active item and nearest rival.
export function orchardHud(bar, race, players) {
  const { all, length, cx, laps = 2 } = race;
  bar.replaceChildren();
  const views = all.slice(0, players).map((p, i) => {
    const panel = document.createElement("div");
    panel.className = "instruments";
    panel.innerHTML = `
      <div class="place shell">${pilot(p.driverId ?? i)}<strong></strong><sup></sup><span>/ ${all.length}</span><em>${players > 1 ? "P" + (i + 1) : "YOU"}</em></div>
      <div class="rival"></div>
      <div class="lap shell"><i></i>Lap <strong></strong> / ${laps}<time></time></div>
      <div class="pace">
        <svg viewBox="0 0 100 100">
          <path d="M14 80A47 47 0 1 1 86 80" stroke="#151934" stroke-width="5" fill="#14203ee6"/>
          <g fill="none" stroke-width="7">
          <path d="M18 77A42 42 0 1 1 82 77" stroke="#9ca8cf"/>
          <path d="M18 77A42 42 0 1 1 82 77" pathLength="100" stroke="currentColor" stroke-dasharray="100"/>
          <path d="M24 72A34 34 0 1 1 76 72" stroke-width="4" stroke="#fff" pathLength="100" stroke-dasharray=".55 3.45"/>
          </g>
          <path d="M45 1h10l-5 14Z" fill="#ff572c" stroke="#fff"/>
        </svg>
        <strong></strong>KM/H
      </div>
      <div class="item shell"><span></span><kbd></kbd><div></div></div>
      <div class="effect"></div>
      <div class="route"><svg viewBox="-10 -10 220 80"><path/><path/><path pathLength="100" stroke-dasharray="100"/></svg></div>
      <div class="launch"></div><div class="warning"></div><div class="objective"></div>`;
    const [
      place,
      rival,
      lap,
      pace,
      item,
      effect,
      route,
      launch,
      warning,
      objective,
    ] = panel.children;
    const modeRank = race.mode !== "ghost" && race.mode !== "heist";
    const gauge = pace.querySelectorAll("path");
    const paths = route.querySelectorAll("path");
    const offsets = Array.from({ length: 161 }, (_, j) =>
      cx((length * j) / 160),
    );
    const scale = 25 / Math.max(1, ...offsets.map(Math.abs));
    const y = (t) => 30 - cx(length * t) * scale;
    const d = offsets
      .map((x, j) => (j ? "L" : "M") + j * 1.25 + " " + (30 - x * scale))
      .join("");
    for (const path of paths) path.setAttribute("d", d);
    const dots = all.map((q, j) => {
      const dot = document.createElement("i");
      dot.className = q === p ? "self" : "";
      dot.style.backgroundColor = colors[q.driverId ?? j];
      route.append(dot);
      return dot;
    });
    bar.append(panel);
    let inventory,
      lapNo = 1,
      start = 0,
      lapTime = 0;
    return () => {
      const rank = position(p, all);
      if (modeRank) {
        display(place.children[1], rank);
        display(place.children[2], ["", "st", "nd", "rd"][rank] || "th");
      }
      const nearest = all.reduce(
        (a, b) =>
          b === p || b.finished || b.out
            ? a
            : !a || Math.abs(b.s - p.s) < Math.abs(a.s - p.s)
              ? b
              : a,
        null,
      );
      const gap = nearest ? Math.round(Math.abs(nearest.s - p.s)) : 0;
      const name = race.names?.[all.indexOf(nearest)] ?? "Rival";
      if (modeRank)
        display(
          rival,
          !nearest || p.finished
            ? ""
            : gap === 0
              ? name + " alongside"
              : (nearest.s > p.s ? "▲ " : "▼ ") + name + "  " + gap + " m",
        );
      const now = race.elapsed ?? 0;
      const current = Math.min(laps, 1 + Math.floor(Math.max(0, p.s) / length));
      if (current !== lapNo) {
        lapNo = current;
        start = now;
      }
      if (!p.finished) lapTime = now - start;
      display(lap.querySelector("strong"), current);
      if (modeRank) display(lap.lastChild, clock(lapTime));
      const { mode, grace } = race;
      if (mode === "heist" || mode === "ghost") {
        place.children[3].hidden = true;
        display(place.children[1], mode === "heist" ? p.points : "PB");
        display(place.children[2], mode === "heist" ? " pts" : "");
        const target =
          players === 1
            ? "Goal " + 160 * laps
            : "P" + (2 - i) + " · " + all[1 - i].points + " pts";
        display(
          rival,
          mode === "heist" ? target : p.best ? clock(p.best) : "First run",
        );
        display(lap.lastChild, clock(p.finished ?? now));
      }
      const urgent =
        mode === "heist"
          ? p.haul > 0 && race.finish - p.s < 125
          : race.danger === p;
      objective.classList.toggle("urgent", urgent);
      let cue = "";
      if (mode === "heist")
        cue = p.haul
          ? (i ? "3" : "L") + " / X  Bank +" + p.haul + "  ·  ×" + p.streak
          : "Find fruit";
      if (mode === "knockout") {
        display(place.children[3], "/ " + (p.out ? 8 : race.survivors));
        if (!p.out && now < race.cutUntil) display(rival, race.cutMessage);
        cue = p.out
          ? "Out · Watching leader"
          : race.survivors === 2
            ? "Final sprint"
            : (urgent ? "Pass now" : race.survivors + " left") +
              " · Cut in " +
              race.cutDistance +
              " m";
        if (p.out) {
          display(rival, "Eliminated");
          item.hidden = true;
        }
      }
      if (mode === "ghost")
        cue = p.best
          ? ((p.delta ?? 0) > 0 ? "+" : "") +
            (p.delta ?? 0).toFixed(2) +
            " s vs best"
          : "Set a best time";
      if (grace && !p.finished) cue = grace + "s · " + cue;
      display(
        objective,
        p.finished && grace ? "Waiting · " + grace + "s" : cue,
      );
      const speed = Math.round(p.v * 3.6),
        power = Math.min(1, speed / 265);
      display(pace.querySelector("strong"), speed);
      gauge[2].style.strokeDashoffset = 100 - 100 * power;
      gauge[4].setAttribute("transform", `rotate(${260 * power - 130} 50 50)`);
      const items = [p.gadget, ...(p.reserve ?? [])].filter(Boolean);
      const key = items.join(",");
      if (!p.out && inventory !== key) {
        inventory = key;
        item.hidden = !key;
        display(item.firstChild, items[0] || "");
        display(
          item.children[1],
          (i ? "3  " : "L / X  ") + (verbs[items[0]] || ""),
        );
        item.lastChild.innerHTML = items
          .map(
            (name) => `<svg viewBox="0 0 40 40">${gadgets[name] || ""}</svg>`,
          )
          .join("");
      }
      display(
        warning,
        p.out || p.finished || race.countdown > 0 ? "" : p.warning || "",
      );
      const impact = p.stun > 0;
      const tier =
        p.charge >= 2 ? 3 : p.charge >= 1.15 ? 2 : p.charge >= 0.34 ? 1 : 0;
      display(
        effect,
        p.out
          ? ""
          : p.finished
            ? "Finished"
            : impact
              ? p.msg || "Hit!"
              : p.charge > 0
                ? "Drift " +
                  ["", "I", "II", "III"][tier] +
                  "  " +
                  Math.floor(p.charge * 50) +
                  "%"
                : p.h
                  ? "Airborne"
                  : p.draft > 0.5
                    ? "Slipstream"
                    : p.ttl > 0
                      ? p.msg
                      : p.boost > 0
                        ? "Boost"
                        : "",
      );
      effect.style.setProperty("--charge", Math.round(50 * p.charge) + "%");
      effect.style.color = ["#fff", "#61ffff", "#ffdc37", "#ff82d8"][tier];
      panel.classList.toggle("turbo", p.boost > 0);
      panel.classList.toggle("impact", impact);
      panel.classList.toggle("protected", p.immunity > 0 && !impact);
      const signal =
        race.countdown > 0
          ? Math.ceil(race.countdown)
          : now < 0.72 && !p.finished
            ? "Go!"
            : "";
      if (String(signal) !== launch.textContent) {
        display(launch, signal);
        launch.animate(
          [
            { transform: "scale(1.5)", opacity: 0.2 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { duration: 210 },
        );
      }
      // Keep clustered icons readable without moving the player's marker.
      const occupied = [];
      for (let n = 0; n < all.length; n++) {
        const j = (i + n) % all.length,
          q = all[j];
        if (q.out) {
          dots[j].hidden = true;
          continue;
        }
        const t = q.finished ? 1 : Math.max(0, q.s / length) % 1;
        const x0 = 10 + 200 * t,
          y0 = 10 + y(t);
        let x = x0,
          yPos = y0;
        for (const [dx, dy] of slots) {
          const u = x0 + dx,
            v = y0 + dy;
          if (u < 5 || u > 215 || v < 4 || v > 80) continue;
          if (
            occupied.some(
              ([a, b], index) =>
                (u - a) ** 2 + (v - b) ** 2 < (index === 0 ? 23 : 17) ** 2,
            )
          )
            continue;
          x = u;
          yPos = v;
          break;
        }
        occupied.push([x, yPos]);
        dots[j].style.left = x / 2.2 + "%";
        dots[j].style.top = yPos / 0.8 + "%";
        if (p === q) paths[2].style.strokeDashoffset = 100 * (1 - t);
      }
    };
  });
  return () => views.forEach((draw) => draw());
}
