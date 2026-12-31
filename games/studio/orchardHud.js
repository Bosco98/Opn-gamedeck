import { position } from "./orchard.js";
// One instrument panel per viewport. Plot the full lap against distance.
export function orchardHud(bar, { all, length, cx }, players) {
  bar.replaceChildren();
  const views = all.slice(0, players).map((p, i) => {
    const panel = document.createElement("div");
    panel.className = "instruments";
    panel.innerHTML = `<div class="place"><strong></strong> / ${all.length}</div><div class="lap"></div>
 <div class="pace"><strong></strong> KM/H</div><div class="item"></div>
 <div class="effect"></div><div class="route"><svg viewBox="0 0 200 52"><path fill="none" stroke="#ffedaa" stroke-width="3"/></svg></div>`;
    const [place, lap, pace, item, effect, route] = panel.children;
    const path = route.querySelector("path");
    const y = (t) => 26 - cx(t * length) * 0.82;
    path.setAttribute(
      "d",
      Array.from(
        { length: 161 },
        (_, j) => (j ? "L" : "M") + j * 1.25 + " " + y(j / 160),
      ).join(" "),
    );
    const dots = all.map((q) => {
      const dot = document.createElement("i");
      dot.className = q === p ? "self" : "";
      route.append(dot);
      return dot;
    });
    bar.append(panel);
    return () => {
      const rank = position(p, all);
      place.firstChild.textContent =
        (players > 1 ? "P" + (i + 1) + "  " : "") +
        rank +
        ["", "ST", "ND", "RD", "TH", "TH", "TH"][rank];
      lap.textContent =
        "LAP  " + Math.min(2, 1 + Math.floor(p.s / length)) + " / 2";
      pace.firstChild.textContent = Math.round(p.v * 3.6);
      item.textContent = p.gadget ? (i ? "3   " : "X / L   ") + p.gadget : "";
      effect.textContent = p.finished
        ? "FINISHED"
        : p.charge > 0
          ? "DRIFT " + Math.floor(p.charge * 50) + "%"
          : p.h
            ? "AIRBORNE"
            : p.draft > 0.5
              ? "SLIPSTREAM"
              : p.ttl > 0
                ? p.msg
                : p.boost > 0
                  ? "BOOST"
                  : "";
      panel.classList.toggle("turbo", p.boost > 0);
      for (const [j, q] of all.entries()) {
        const t = Math.min(q.s / length, 1.99999) % 1;
        dots[j].style.left = t * 100 + "%";
        dots[j].style.top = (y(t) / 52) * 100 + "%";
      }
    };
  });
  return () => views.forEach((draw) => draw());
}
