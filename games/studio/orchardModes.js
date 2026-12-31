import * as T from "three";

export const events = {
  classic: {
    name: "Classic",
    tag: "Pack race",
    rule: "Beat seven rivals. Draft, release drifts for speed and fire gadgets.",
  },
  heist: {
    name: "Orchard Heist",
    tag: "Bank or risk it",
    rule: "Collect fruit to build a 5× streak. Gold trios pay triple. Press X or L to bank before a crash or the finish.",
  },
  knockout: {
    name: "Knockout",
    tag: "Survive six cuts",
    rule: "Each time the leader crosses a red gate, the last kart drops out. Survive six cuts, then win the sprint.",
  },
  ghost: {
    name: "Ghost Run",
    tag: "Personal best",
    rule: "Race a clean course against your best run. No contact or gadgets. Set a time to unlock your ghost.",
  },
};

export function collect(p, value) {
  p.streak = Math.min(5, p.streak + 1);
  p.haul += value * p.streak;
}
export function settle(p, bank) {
  const value = p.haul;
  if (bank) p.points += value;
  p.streak = p.haul = 0;
  return value;
}
export function cutAt(finish, index) {
  return finish * (0.25 + 0.13 * index);
}
export function cutField(race, tell) {
  const live = race.all.filter((q) => !q.out).sort((a, b) => b.s - a.s);
  if (live.length > 2) {
    const line = cutAt(race.finish, 8 - live.length);
    if (live[0].s >= line) {
      const last = live.pop();
      last.out = live.length + 1;
      last.v = 0;
      last.root.visible = false;
      race.cutMessage = last.name + " out";
      race.cutUntil = race.elapsed + 1.2;
      if (live.length > 2) tell(live.at(-1), "Last place!", 190);
    }
  }
  race.survivors = live.length;
  race.leader = live[0];
  race.danger = live.length > 2 ? live.at(-1) : null;
  race.cutDistance = Math.max(
    0,
    Math.ceil(cutAt(race.finish, 8 - live.length) - live[0].s),
  );
}

export function fruitModel() {
  const sphere = new T.SphereGeometry(0.49, 14, 10);
  const leaf = new T.MeshLambertMaterial({ color: 0x56fa77 });
  const flesh = [0xff4825, 0xffbd09].map(
    (color) =>
      new T.MeshPhongMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.32,
        shininess: 45,
      }),
  );
  const ring = new T.TorusGeometry(0.83, 0.045, 6, 28);
  const light = new T.MeshBasicMaterial({ color: 0xfff6a4 });
  return (g, gold) => {
    const add = (x, y) => {
      const fruit = new T.Mesh(sphere, flesh[+gold]);
      fruit.position.set(x, y, 0);
      fruit.scale.setScalar(gold ? 0.84 : 1);
      const top = new T.Mesh(sphere, leaf);
      top.position.set(0.14, 0.51, 0);
      top.scale.set(0.59, 0.17, 0.32);
      top.rotation.z = 0.55;
      fruit.add(top);
      g.add(fruit);
    };
    if (gold) {
      add(-0.42, 1);
      add(0.42, 1);
      add(0, 1.72);
    } else add(0, 1.16);
    const hoop = new T.Mesh(ring, light);
    hoop.position.y = gold ? 1.3 : 1.16;
    if (gold) hoop.scale.setScalar(1.28);
    g.add(hoop);
  };
}

export function raceGates({ finish, cx, cy, mesh, box }) {
  for (let i = 0; i < 6; i++) {
    const s = cutAt(finish, i),
      x = cx(s),
      y = cy(s);
    for (const f of [-1, 1]) {
      mesh(null, box, 0x271735, x + f * 6.92, y + 3.6, -s, 0.42, 7.2, 0.65);
      mesh(
        null,
        box,
        0xff2850,
        x + f * 6.92,
        y + 3.6,
        -s + 0.36,
        0.32,
        7,
        0.12,
      );
    }
    mesh(null, box, 0xae0a33, x, y + 7, -s, 14, 0.92, 0.62);
    for (let j = -5; j <= 5; j++)
      for (const f of [-1, 1])
        mesh(
          null,
          box,
          0xffedde,
          x + j * 1.15 + f * 0.17,
          y + 7,
          -s + 0.35,
          0.53,
          0.14,
          0.09,
          0,
          0,
          f * 0.69,
        );
    mesh(null, box, 0xff274d, x, y + 0.08, -s, 13.7, 0.05, 0.32);
  }
}

// Personal records are local to a circuit, lap count, chassis and start slot.
const memory = new Map();
function read(key) {
  try {
    const data = JSON.parse(globalThis.localStorage?.getItem(key) ?? "null");
    if (
      data?.time > 0 &&
      data.time <= 120 &&
      Array.isArray(data.samples) &&
      data.samples.length > 1 &&
      data.samples.length <= 2500 &&
      data.samples.every(
        (row) =>
          Array.isArray(row) && row.length === 5 && row.every(Number.isFinite),
      )
    )
      return memory.get(key)?.time < data.time ? memory.get(key) : data;
  } catch {}
  return memory.get(key);
}
export function recordKey(entry, i) {
  return (
    "orchard:ghost:1:" + [entry.circuit, entry.laps, entry.kart, i].join(":")
  );
}
export function ghostTrack(scene, p, key) {
  const best = read(key),
    samples = [];
  let model,
    cursor = 0,
    saved = false;
  if (best) {
    model = p.root.clone();
    const glass = new T.MeshBasicMaterial({
      color: 0x51f5ff,
      transparent: true,
      depthWrite: false,
      opacity: 0.19,
    });
    model.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = false;
      m.receiveShadow = false;
      if (m.material.transparent || m.material.isShaderMaterial)
        m.visible = false;
      m.material = glass;
    });
    scene.add(model);
    model.visible = false;
    p.best = best.time;
  }
  function tick(t) {
    if (saved) return;
    if (!samples.length || t + 1e-7 >= samples.length * 0.05 || p.finished)
      samples.push(
        [p.finished ?? t, p.s, p.x, p.h, p.root.rotation.y].map(
          (n) => Math.round(n * 1000) / 1000,
        ),
      );
    if (best) {
      const a = best.samples;
      while (cursor + 1 < a.length && a[cursor + 1][1] < p.s) cursor++;
      const from = a[cursor],
        to = a[cursor + 1] ?? from;
      const f = Math.min(
        1,
        Math.max(0, (p.s - from[1]) / Math.max(0.001, to[1] - from[1])),
      );
      p.delta = (p.finished ?? t) - (from[0] + f * (to[0] - from[0]));
    }
    if (p.finished) {
      saved = true;
      if (!best || p.finished < best.time) {
        p.record = true;
        const data = { time: p.finished, samples };
        memory.set(key, data);
        try {
          globalThis.localStorage?.setItem(key, JSON.stringify(data));
        } catch {}
      }
    }
  }
  function show(t, active, cx, cy, pitch) {
    if (!model) return;
    model.visible = active && t < best.time;
    if (!model.visible) return;
    const a = best.samples;
    const j = Math.min(Math.floor(t * 20), a.length - 2);
    const f = Math.min(
      1,
      Math.max(0, (t - a[j][0]) / Math.max(0.001, a[j + 1][0] - a[j][0])),
    );
    const at = (k) => a[j][k] + (a[j + 1][k] - a[j][k]) * f;
    const s = at(1);
    model.visible = s > p.s - 1 && Math.hypot(s - p.s, at(2) - p.x) > 0.8;
    model.position.set(cx(s) + at(2), cy(s) + 0.045 + at(3), -s);
    model.rotation.set(pitch(s), at(4), 0, "YXZ");
  }
  return { tick, show };
}
