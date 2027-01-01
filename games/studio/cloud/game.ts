import * as T from "three";
import { trial, gates, distance, cx, cy, type Input } from "./ride.ts";
import { world } from "./world.ts";
import { suit } from "./light.ts";
import { rushBike } from "../rushBike.js";
import { createClock } from "./clock.ts";
import { dust } from "../dust.js";
import "./pass.css";
type Context = {
  bar: HTMLElement;
  scene: T.Scene;
  players: number;
  inputs: Input[];
  camera: T.PerspectiveCamera;
  end: (title: string, detail: string) => void;
  fx: (frequency: number, duration?: number) => void;
  roadSound: (kind: string, strength: number) => void;
};
export function passage({
  bar,
  scene,
  players,
  inputs,
  camera,
  end,
  fx,
  roadSound,
}: Context) {
  const update = world(scene),
    clock = createClock(),
    { state, tick } = trial(players);
  let t = -2.5;
  const spray = dust({ scene, game: "pass", cx, cy });
  const bikes = state.riders.map((p, i) => {
    const bike = rushBike(
        i,
        i ? [0xe54367, 0xffda99, 0x40e9ed] : [0x0960cf, 0x4effd5, 0xff9358],
      ),
      probe = suit(bike.root);
    scene.add(bike.root);
    return {
      root: bike.root,
      pose: bike.pose,
      probe,
      x: p.x,
      cam: 0,
      buffer: false,
    };
  });
  bar.innerHTML = state.riders
    .map(
      () =>
        '<article><output></output><strong></strong><em></em><span></span><meter max="' +
        distance +
        '"></meter></article>',
    )
    .join("");
  const hud = [...bar.children].map((el) => [...el.children]);
  function view(i: number) {
    const p = state.riders[i],
      b = bikes[i],
      s = p.s;
    update(s);
    // Keep the near rider visible when the team chooses the same gate.
    bikes.forEach((bike, k) => {
      const q = state.riders[k];
      bike.root.visible =
        k === i || q.s > s + 2 || (s - q.s < 1.5 && Math.abs(p.x - q.x) > 1);
    });
    camera.position.set(
      cx(s - 5) + b.x * 0.93,
      cy(s) + 2.49 + b.cam * 0.57,
      -s + 5,
    );
    camera.lookAt(
      cx(s + 8) + p.x * 0.64,
      cy(s + 8) + 1.47 + b.cam * 0.23,
      -s - 8,
    );
    camera.fov =
      57 + Math.min(7, p.v * 0.25) + p.tuck * 2 + (players === 2 ? 6 : 0);
    camera.far = 840;
    camera.updateProjectionMatrix();
  }
  function step(dt: number) {
    if (state.result) return;
    const before = t;
    t += dt;
    if (Math.ceil(-before) !== Math.ceil(-t) && before <= 0)
      fx(t < 0 ? 450 : 940);
    const old = state.riders.map((p) => [p.next, p.landing]);
    for (const [i, b] of bikes.entries())
      if (t > 0 && inputs[i].press.b) b.buffer = true;
    if (t > 0)
      clock.advance(Math.min(t, dt), () => {
        tick(
          bikes.map((b, i) => ({ ...inputs[i], press: { b: b.buffer } })),
          1 / 120,
        );
        bikes.forEach((b) => (b.buffer = false));
      });
    for (const [i, p] of state.riders.entries()) {
      const s = p.s,
        b = bikes[i],
        h = hud[i],
        j = gates[p.next];
      const vault = j && p.x * j.side > 0.24;
      const miss = j && Math.abs(p.x) <= 0.24;
      const close = j && j.s - s < p.v * 0.55;
      if (p.next !== old[i][0]) {
        if (p.crash) roadSound("grit", 1);
        else fx(p.boost ? 1060 : 720, 0.18);
      }
      if (p.landing > old[i][1]) roadSound("land", 0.8);
      b.cam = T.MathUtils.damp(b.cam, p.h, 8, dt);
      b.x = T.MathUtils.damp(b.x, p.x, 12, dt);
      b.root.position.set(cx(s) + p.x, cy(s) + 0.035 + p.h, -s);
      b.root.rotation.set(
        Math.atan((cy(s + 1) - cy(s - 1)) / 2) + 0.04 * p.vy,
        -Math.atan((cx(s + 1) - cx(s - 1)) / 2) - p.turn * 0.23,
        -p.turn * 0.3 + p.crash * 0.21 * Math.sin(p.crash * 27),
        "YXZ",
      );
      b.probe(s);
      b.pose({ ...p, air: p.air + (p.tuck > 0.05 ? 0.22 * p.tuck : 0) }, t);
      h[0].textContent =
        (players > 1 ? "Team  " : "") +
        Math.max(0, state.left).toFixed(1) +
        " s";
      h[0].classList.toggle("last", state.left < 10);
      h[1].textContent = p.finished
        ? "Arrived"
        : t < 0
          ? String(Math.ceil(-t))
          : p.ttl
            ? p.notice
            : j
              ? (miss
                  ? "Pick a gate"
                  : vault
                    ? close && !p.air
                      ? "Jump now"
                      : "Vault  +" + 3 / players
                    : "Open  +" + 1 / players) +
                "   /   " +
                Math.ceil(j.s - s) +
                " m"
              : "Final stretch";
      h[1].classList.toggle("vault", !!vault && !p.ttl && t >= 0);
      h[2].textContent = Math.round(p.v * 3.6) + " km/h";
      h[3].textContent =
        p.next +
        " / " +
        gates.length +
        " gates   ·   " +
        Math.max(0, Math.ceil(distance - s)) +
        " m left";
      (h[4] as HTMLMeterElement).value = s;
    }
    if (t > 0)
      spray(
        dt,
        state.riders.map((p, i) => Object.assign(p, { root: bikes[i].root })),
        () => false,
      );
    view(0);
    if (state.result)
      end(
        state.result,
        state.time.toFixed(1) +
          " s ridden   ·   " +
          state.riders
            .map((p, i) => "P" + (i + 1) + " earned " + p.bonus + " s")
            .join("  /  "),
      );
  }
  step.view = view;
  step.preview = (_: number, now: number) => {
    update(0);
    camera.position.set(-1.6 + 0.3 * Math.sin(now * 0.27), 1.02, -3.35);
    camera.lookAt(0.25, 0.91, 0);
    camera.fov = 41;
    camera.updateProjectionMatrix();
  };
  return step;
}
