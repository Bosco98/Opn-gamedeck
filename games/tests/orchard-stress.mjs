// Run with node tests/orchard-stress.mjs. Each line reports one completed race.
import { course } from "../studio/course.js";
import { position } from "../studio/orchard.js";
import * as T from "three";

const scenarios = ["idle", "throttle", "drift", "pursuit", "brake", "random"];
for (let i = 0; i < 36; i++) {
  const players = i >= 18 ? 2 : 1,
    hz = [60, 24, 90][Math.floor(i / 6) % 3],
    mode = i % 6;
  let result,
    frames = 0,
    items = 0,
    air = 0,
    draft = 0,
    boost = 0,
    seed = i + 1,
    passes = 0,
    rank = 8;
  const inputs = Array.from({ length: players }, () => ({ press: {} }));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera();
  const circuit = (mode + Math.floor(i / 6)) % 3,
    laps = 1 + (Math.floor(i / 6) % 3);
  const step = course({
    entry: {
      driver: [i % 8, (i + 1) % 8],
      kart: (mode + 1) % 3,
      circuit,
      laps,
    },
    scene,
    camera,
    inputs,
    game: "rally",
    players,
    hud() {},
    fx() {},
    end(...s) {
      result = s;
    },
  });
  const { all } = step.race;
  while (!result && frames < 125 * hz) {
    const t = frames / hz;
    for (let j = 0; j < players; j++) {
      const p = inputs[j],
        a = all[j],
        m = j ? (mode + 1) % 6 : mode;
      p.press = {};
      p.a = m !== 0;
      p.b = false;
      p.y = 0;
      p.x = 0;
      if (m === 2) {
        p.b = (t * 60) % 110 < 60;
        p.x = Math.sin(t * 60 * 0.078) * 0.45;
        if (Math.round(t * 60) % 85 === 0) p.press.x = true;
      }
      if (m === 3) {
        p.x = Math.min(1, Math.max(-1, (Math.sin(t * 1.4) * 3 - a.x) * 0.5));
        p.b = t % 2 < 0.95;
        p.press.x = !!a.gadget;
      }
      if (m === 4) {
        p.x = Math.sign(Math.sin(t));
        p.b = true;
        p.yBtn = t % 3 < 0.5;
      }
      if (m === 5) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        p.x = seed / 2 ** 31 - 1;
        p.b = t % 3 < 1.4;
        p.press.x = t % 1 < 0.05;
      }
    }
    const a = all[0];
    if (a.gadget && inputs[0].press.x) items++;
    step(1 / hz);
    if (players === 2) step.view(1);
    const r = position(a, all);
    if (r < rank) passes++;
    rank = r;
    if (
      !camera.position.toArray().every(Number.isFinite) ||
      all.some(
        (q) =>
          !Number.isFinite(q.s + q.x + q.v + q.h) ||
          q.v < 0 ||
          Math.abs(q.x) > 6.1,
      )
    )
      throw Error(`Non-finite camera or invalid kart state in race ${i}`);
    if (a.h) air++;
    if (a.draft > 0.5) draft++;
    if (a.boost > 0) boost++;
    frames++;
  }
  if (!result) throw Error(`Race ${i} stalled`);
  console.log(
    JSON.stringify({
      i,
      scenario: scenarios[mode],
      hz,
      circuit,
      laps,
      players,
      result: result[0],
      rank,
      seconds: Math.round(frames / hz),
      dist: all.map((q) => Math.round(q.s)),
      items,
      air,
      draft,
      boost,
      passes,
    }),
  );
  scene.clear();
}
