import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import king from "./king.glb?url";
import wheel from "./wheel.glb?url";
import { lanternX } from "./encounters.js";

function beast(world) {
  const body = new T.Group(),
    cube = new T.BoxGeometry();
  function block(x, y, z, w, h, d, color, angle = 0) {
    const part = new T.Mesh(
      cube,
      new T.MeshLambertMaterial({
        color,
        emissive: color,
        emissiveIntensity: color === 0xffdb7c ? 1.5 : 0.24,
      }),
    );
    part.scale.set(w, h, d);
    part.position.set(x, y, z);
    part.rotation.z = angle;
    body.add(part);
    return part;
  }
  const hide = [0x924031, 0x485269, 0x356fa8, 0x653469][world],
    light = 0xffdb7c;
  block(0, 0, 0, 1.58, 1.5, 1.03, hide);
  block(0, 0.15, 0.51, 1.34, 0.91, 0.38, 0x171633);
  block(0, -0.37, 0.74, 0.62, 0.44, 0.24, world === 2 ? 0xf9a83c : hide);
  for (const d of [-1, 1]) {
    block(0.34 * d, 0.19, 0.75, 0.35, 0.13, 0.11, light, d * 0.28);
    block(0.39 * d, 0.44, 0.72, 0.72, 0.2, 0.22, hide, d * 0.35);
    block(0.46 * d, -0.9, 0, 0.27, 0.61, 0.51, 0x2e223b);
    if (world === 0) {
      block(0.76 * d, 1.09, 0, 0.16, 1.4, 0.2, 0xf0bb62, -d * 0.34);
      block(1.16 * d, 1.09, 0, 0.69, 0.17, 0.18, 0xe99035, d * 0.37);
      block(1.43 * d, 1.41, 0, 0.15, 0.58, 0.19, light);
      block(0.94 * d, 0.56, 0, 0.56, 0.3, 0.32, hide, d * 0.37);
    } else if (world === 2) {
      for (let i = 0; i < 5; i++)
        block(
          d * (0.83 + i * 0.24),
          0.23 + i * 0.145,
          0.05,
          0.32,
          1.66 - i * 0.13,
          0.34,
          i % 2 ? 0x74cce4 : hide,
          -d * 0.41,
        );
    } else {
      for (let i = 0; i < 5; i++)
        block(
          d * 1.02,
          0.66 - i * 0.32,
          0,
          0.68,
          0.27,
          0.5,
          i % 2 ? 0xe34e24 : hide,
          d * (0.62 - 0.3 * i),
        );
      for (let i = 0; i < 3; i++) block(d * (0.13 + i * 0.22), -0.56, 0.77, 0.11, 0.31, 0.17, light);
    }
  }
  return body;
}
export function install(scene) {
  const models = [beast(0), new T.Group(), beast(2), beast(3), new T.Group()];
  for (const [id, url] of [
    [1, wheel],
    [4, king],
  ])
    new GLTFLoader().load(url, ({ scene: model }) => {
      model.traverse((m) => {
        if (!m.isMesh) return;
        const c = m.material.color;
        m.material = new T.MeshLambertMaterial({
          color: c,
          emissive: c,
          emissiveIntensity: c.g > 0.46 ? 1 : 0.23,
        });
      });
      models[id].add(model);
    });
  scene.add(...models);
  return (run) => {
    const b = run.boss;
    models.forEach((m, i) => {
      m.visible = !!b && run.world === i;
      if (!m.visible) return;
      m.position.set(b.x, b.y + 0.13, -0.06);
      m.rotation.z = i === 1 ? -(b.x - b.center) * 0.82 : Math.sin(b.age * 4) * 0.058;
      m.rotation.y = i === 1 ? 0 : -0.26 * Math.sign(b.x - b.center);
      m.scale.setScalar((i === 4 ? 0.85 : 1) * (b.hit ? 0.87 : 1));
    });
  };
}

export function drawQuests(run, t, X, Y, rect, aura) {
  const gem = (x, y, r, c) => {
    for (let i = -r; i <= r; i++) rect(x - r + Math.abs(i), y + i, (r - Math.abs(i)) * 2 + 1, 1, c);
  };
  for (const p of run.players) {
    if (!p || !(p.shieldTime > 1.34)) continue;
    const x = X(p.x),
      y = Y(p.y + 0.92);
    aura(x, y, 46, "#32cfff8c");
    for (let i = 0; i < 48; i++)
      rect(
        x + 32 * Math.cos((i * Math.PI) / 24),
        y + 32 * Math.sin((i * Math.PI) / 24),
        3,
        3,
        "#9dfdff",
      );
  }
  const b = run.boss;
  if (b) {
    const x = X(b.x, b.y),
      y = Y(b.y);
    const color = b.open ? "#6bffe2" : "#fe467a";
    aura(x, y, 72, color + "64");
    if (b.open) gem(x, Y(b.y + 1.75), 6, color);
    if (b.hit) aura(x, y, 120, "#ffdb86ab");
    for (const s of b.shots) {
      aura(X(s.x), Y(s.y), 35, "#abf3ffbb");
      gem(X(s.x), Y(s.y), 8, "#baffff");
    }
    if (b.marks && b.t < 1.34)
      for (const mark of b.marks) {
        const height = b.t > 0.83 ? 120 : 6;
        rect(X(mark) - 29, Y(0) - height, 58, height, "#ff345ccc");
      }
    if (b.stage === 1)
      b.lit.forEach((on, i) => {
        const x = X(lanternX(b, i));
        rect(x - 2, Y(1.2), 4, 34, "#965137");
        rect(x - 10, Y(1.35), 20, 26, "#341e39");
        rect(x - 7, Y(1.27), 14, 19, on ? "#ffffae" : "#58809b");
        aura(x, Y(1), 44, on ? "#ff9a00ec" : "#6eeaff66");
      });
    if (b.stage === 2)
      for (let i = 0; i < 32; i++)
        rect((i * 127 - Math.cos(b.t * 0.94) * 177 + 640) % 640, 86 + i * 6, 34, 1, "#85efff84");
    return;
  }
  if (run.mode === "chase") {
    const edge = X(run.wall);
    rect(0, 0, Math.max(0, edge), 360, "#1a092bea");
    for (let i = 0; i < 40; i++) aura(edge + Math.sin(i + t * 7) * 6, i * 9, 27, "#f2227449");
  }
  for (const s of run.shards) {
    if (s.taken) continue;
    const x = X(s.x),
      y = Y(s.y) + Math.sin(t * 3) * 3;
    aura(x, y, 31, "#4ceaffbd");
    gem(x, y, 8, "#4ad9ff");
    gem(x, y, 4, "#f5ffff");
  }
  for (const f of run.foes) {
    if (f.dead) continue;
    const x = X(f.x),
      y = Y(f.y);
    if (x < -40 || x > 680) continue;
    if (f.keeper) {
      const c = f.warning ? "#ff663f" : "#66e6d1";
      aura(x, y - 12, 58, c + "88");
      rect(x - 23, y - 27, 46, 41, "#251836");
      rect(x - 20, y - 25, 40, 13, "#693959");
      for (const d of [-1, 1]) {
        rect(x + d * 21 - 5, y - 20, 10, 31, c);
        rect(x + d * 14 - 4, y - 35, 8, 14, "#ffc55f");
      }
      for (let i = 0; i < f.max; i++)
        rect(x - f.max * 6 + i * 12, y - 47, 10, 4, i < f.hp ? c : "#462d46");
      if (f.wave != null && !f.reflected) {
        const wx = X(f.wave);
        aura(wx, Y(0.4), 33, "#ff412bdd");
        for (let i = 0; i < 5; i++) rect(wx + i * 4, Y(0) - 24 + i * 4, 4, 24 - i * 4, "#ffe873");
      }
    }
    if (f.guard) {
      const lamp = X(f.home),
        h = Y(f.base + 2.34) + 2 * Math.sin(t * 4);
      aura(lamp, h, 30, "#ffbb44ad");
      gem(lamp, h, 7, "#fff49b");
      for (let i = -1; i <= 1; i++) rect(lamp + i * 9 - 1, h - 12, 2, 24, "#803758");
      for (const i of [-1, 1]) rect(lamp - 12, h + i * 12, 24, 3, "#eb9162");
    }
    aura(x, y, 38, f.warning ? "#ff9f1dca" : "#ff135e87");
    if (f.warning) {
      rect(x - 2, y - 33, 4, 9, "#ffe381");
      rect(x - 2, y - 22, 4, 3, "#ffe381");
    }
    for (const d of [-1, 1]) {
      rect(x + 10 * d - 3, y - 15, 6, 12, "#9d315f");
      rect(x + 14 * d - 6, y + 6, 11, 5, "#512345");
      if (f.flying)
        for (let i = 0; i < 5; i++)
          rect(x + d * (12 + 3 * i), y - 6 + i * Math.sin(14 * t) * 3, 4, 11 - i, "#995fce");
    }
    rect(x - 13, y - 8, 26, 17, "#4d224b");
    rect(x - 10, y - 11, 20, 17, "#21132f");
    if (f.guard) {
      rect(x - 17, y - 13, 34, 6, "#b95a34");
      for (const d of [-1, 1]) {
        rect(x + d * 16 - 5, y - 8, 10, 18, "#f99945");
        rect(x + d * 16 - 4, y - 6, 8, 13, "#632943");
      }
      for (let i = 0; i < f.max; i++)
        rect(x - f.max * 5 + i * 10, y + 14, 8, 3, i < f.hp ? "#ffd775" : "#472744");
    }
    if (f.stun > 0.27) rect(x - 11, y - 10, 22, 18, "#fffacc");
    for (const d of [-1, 1]) rect(x + d * 5 - 2, y - 4, 5, 4, "#ff6258");
  }
  for (const g of run.gates)
    if (!g.open) {
      const x = X(g.x),
        y = Y(g.y),
        c = g.flare ? "#c28cff" : "#ffa956";
      rect(x - 10, y - 177, 20, 177, "#1c132de0");
      for (let i = 0; i < 10; i++) {
        rect(x - 12, y - 18 * i - 12, 24, 3, c);
        rect(x - 6 + (i % 2) * 8, y - 18 * i - 10, 3, 16, c);
      }
      aura(x, y - 50, 44, c + "be");
      gem(x, y - 50, 11, c);
      gem(x, y - 50, 6, "#321b32");
    }
  if (run.flash)
    for (const p of run.players)
      if (p?.flare || (p && run.flash > 0.18)) aura(X(p.x), Y(p.y + 1), 180, "#f691ff9a");
}
