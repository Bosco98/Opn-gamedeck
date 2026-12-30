import { install, drawQuests } from "./guardians.js";
const skies = ["vale", "mill", "cliffs", "mines", "spire"].map((id) => {
  const img = new Image();
  img.src = new URL(`./bg-${id}.png`, import.meta.url).href;
  return img;
});
import { duskPass } from "./dusk.js";
import { installLanterns, updateLights } from "./lanterns.js";
import { addPools, updateSurface, drawDebris } from "./surface.js";
import { installSpillways } from "./spillway.js";
let waterfalls;
import { loadWicks } from "./wick.js";
import { aqueduct, platform, woods, illuminate } from "./forest.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import beaconURL from "./beacon.glb?url";

const W = 640,
  H = 360,
  U = W / 24;
const ink = document.getElementById("ink").getContext("2d");
let seed = 8977;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
}
function glow(c, x, y, r, color) {
  const grad = c.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color.slice(0, 7) + "00");
  box(c, x - r, y - r, 2 * r, 2 * r, grad);
}
function backdrop(layer) {
  const tile = document.createElement("canvas");
  tile.width = 960;
  tile.height = H;
  const c = tile.getContext("2d");
  if (!layer) {
    const sky = c.createLinearGradient(0, 0, 0, H);
    ["#020919", "#211b40", "#53425a", "#695361", "#0b192e"].forEach((col, i) =>
      sky.addColorStop(i / 4, col),
    );
    box(c, 0, 0, 960, H, sky);
    for (let i = 0; i < 360; i++) box(c, rnd() * 960, rnd() * 160, 1, 1, "#acdfff88");
  }
  const palette = [
    ["#132946", "#132d4b", "#1a3856"],
    ["#0d2036", "#10233c", "#0e1f35"],
    ["#061122", "#081931", "#071224"],
  ];
  for (let x = 0; x <= 960; x += 5) {
    const y =
      [108, 164, 273][layer] + Math.sin(x * 0.026 + layer) * 26 + Math.sin(x * 0.072) * 8 + rnd() * 11;
    const color = palette[layer][Math.floor(rnd() * 3)];
    box(c, x, y, 6, H - y, palette[layer][0]);
    for (let j = 0; j < 140; j++) {
      const d = rnd() * 28 - 14;
      box(c, x + d, y + d * d * 0.082 + rnd() * 19 - 12, 1 + rnd() * 4, 1 + rnd() * 4, color);
    }
  }
  if (layer === 1) {
    for (const x of falls) {
      const lip = 120 + Math.sin(x) * 17;
      for (let i = -44; i <= 82; i += 3) {
        const y = lip + Math.abs(i - 15) * 0.22 + rnd() * 6;
        box(c, x + i, y, 5, 123, ["#0a1c34", "#0e2139", "#0e2638"][Math.floor(rnd() * 3)]);
        for (let j = 0; j < 19; j++)
          box(c, x + i + rnd() * 15 - 5, y - 6 + rnd() * 12, 2 + rnd() * 3, 3, "#10283a");
      }
      for (let i = 0; i < 34; i++) {
        const top = lip + Math.cos(i * 0.05) * 2 + rnd() * 2;
        const bright = i % 7 < 2;
        box(c, x + i, top, 1, 145, bright ? "#316287" : "#224868");
        box(c, x + i, top, 1, 3, bright ? "#8cd8fd" : "#578baf");
        box(c, x + i, top + 8 + rnd() * 90, 1, 8 + rnd() * 31, "#83c6e54d");
        if (i < 6 || i > 28) box(c, x + i, top + 3, 1, rnd() * 87, "#102942ae");
      }
      for (let i = 0; i < 14; i++) glow(c, x - 20 + rnd() * 80, 241 + rnd() * 20, 29, "#80c7ff35");
    }
  }
  for (let i = 0; i < 38; i++) {
    glow(c, rnd() * 960, [175, 231, 338][layer] + rnd() * 29, 45 + rnd() * 48, "#59bfff1d");
  }
  return tile;
}
const falls = [113, 521, 787];
const layers = [0, 1, 2].map(backdrop);
const bg = document.getElementById("sky").getContext("2d");
const scene = new T.Scene();
const updateGuardian = install(scene);
const camera = new T.PerspectiveCamera(41, W / H, 0.1, 90);
const wicks = loadWicks(scene);
const renderer = new T.WebGLRenderer({
  alpha: true,
  antialias: false,
  canvas: document.getElementById("world"),
});
renderer.setSize(W, H, false);
const lightScene = duskPass(renderer, scene, camera, bg.canvas, W, H);
scene.fog = new T.Fog(0x102746, 14, 37);
scene.add(new T.HemisphereLight(0xa0bdff, 0x364364, 0.99));
const sun = new T.DirectionalLight(0x89b1ff, 1.91);
sun.position.set(-3, 7, -4);
scene.add(sun);
const lights = [0xff7212, 0x37ddff].map((color) => {
  const light = new T.PointLight(color, 23, 9, 1.8);
  scene.add(light);
  return light;
});
aqueduct(scene);
woods(scene);
const particles = [];
export function burst(x, y, n, color) {
  for (let i = 0; i < n; i++)
    particles.push({
      x,
      y,
      dx: (rnd() - 0.6) * 4,
      dy: rnd() * 4,
      life: 0.35 + rnd() * 0.48,
      color,
    });
}
const rect = (x, y, w, h, color) => box(ink, x, y, w, h, color);
const aura = (x, y, r, color) => glow(ink, x, y, r, color);
function flame(x, y, blue, t) {
  const outer = blue ? "#068fff" : "#ff4c06",
    inner = blue ? "#62f8ff" : "#ffb819";
  aura(x, y, 54, outer + "a9");
  aura(x, y, 25, inner + "e5");
  for (let i = -10; i < 10; i += 2) {
    const h = Math.sqrt(100 - i * i),
      extra = Math.sin(i * 5 + t * 10) * 4 - i * 0.5;
    rect(x + i, y - h - extra - 3, 2, h * 1.7 + extra + 3, outer);
    rect(x + i, y - h - extra * 0.45, 2, h * 1.7 + extra * 0.45, inner);
    if (h > 6) rect(x + i, y - h + 6, 2, h * 1.55 - 6, "#fff9b0");
  }
}
function scarf(p, x, y, t) {
  ink.save();
  ink.translate(Math.round(x), Math.round(y));
  ink.scale(p.face, 1);
  for (let i = 0; i < 23; i++)
    rect(
      -3 - i * 2,
      -20 + Math.sin(i * 0.55 - t * 9) * 2 - i * 0.4,
      3,
      7 - i * 0.2,
      p.slot ? "#7ffbfe" : "#e91c00",
    );
  for (let j = 0; j < 20; j++)
    rect(
      -3 - j * 2,
      -20 + Math.sin(j * 0.55 - t * 9) * 2 - j * 0.4,
      3,
      1,
      p.slot ? "#bfffff" : "#ff8341",
    );
  ink.restore();
}
function head(p, x, y, t) {
  ink.save();
  ink.translate(Math.round(x), Math.round(y));
  ink.scale(p.face, 1);
  const core = p.slot ? "#5cefff" : "#ff8f0a",
    shell = p.slot ? "#0888fb" : "#ff4200";
  ink.globalCompositeOperation = "lighter";
  aura(0, 0, 86, shell + "44");
  aura(0, 0, 47, shell + "7a");
  aura(0, 0, 24, core + "af");
  ink.globalCompositeOperation = "source-over";
  for (let i = 0; i < 20; i++) {
    const d = i / 20;
    const u = Math.sin(t * 11 + i * 6.5) * 3 + Math.cos(t * 8 + i * 0.08) * 1.5;
    const trail = p.vx ? 26 : 6;
    rect(-trail * d - 7, -6 - d * 11 + u, 16 - i * 0.47, 7 - d * 5, shell);
    rect(-trail * d - 6, -5 - d * 11 + u, 12 - i * 0.5, 4 - d * 3, core);
  }
  for (let i = -12; i < 12; i++) {
    const h = Math.sqrt(144 - i * i);
    const f = Math.sin(i * 0.53 + t * 11) * 2 + Math.cos(i * 6.8 - t * 9) * 3;
    rect(i, -h + f - 4, 1, h * 2 - f + 4, shell);
    rect(i, -h + f * 0.55 - 1, 1, h * 1.95 - f * 0.55 + 1, core);
    if (h > 5) rect(i, -h + f * 0.37 + 2, 1, h * 1.88 - f * 0.37 - 2, p.slot ? "#91ffff" : "#ffeb43");
    if (h > 7) rect(i + 2, -h + 6, 1, h * 1.7 - 6, "#fffbd6");
  }
  for (const i of [1, 7]) rect(i, 0, 2, 5, "#4a1e10");
  ink.restore();
}
let lastBeacon;
function placeBeacons(stones, meshes) {
  new GLTFLoader().load(beaconURL, ({ scene: model }) => {
    model.traverse((child) => {
      if (child.isMesh) child.material = new T.MeshLambertMaterial({ color: child.material.color });
    });
    for (const s of stones) {
      if (s.kind !== "fire" && s.kind !== "goal") continue;
      const base = model.clone();
      base.position.set(s.center - s.x, 0, -0.34);
      if (s.kind === "goal") lastBeacon = base;
      meshes[s.id].add(base);
    }
  });
}
let cameraY = 2,
  widths,
  meshes,
  center = 3;
export function draw(run, t, dt) {
  if (!meshes) {
    meshes = run.stones.map((s) => platform(scene, s));
    widths = run.stones.map((s) => s.end - s.x);
    placeBeacons(run.stones, meshes);
    installLanterns(run.stones, meshes);
    addPools(run.stones, meshes);
    waterfalls = installSpillways(run.stones, meshes);
  }
  const lead = Math.max(...run.players.filter(Boolean).map((p) => p.x));
  const trail = Math.min(...run.players.filter(Boolean).map((p) => p.x));
  const dest = run.boss ? run.goal : lead + 2.25 - Math.min(4.8, (lead - trail) * 0.48);
  center = Math.abs(dest - center) > 8 ? dest : center + (dest - center) * (1 - Math.exp(-dt * 10));
  layers.forEach((layer, i) => {
    const x = Math.round(-center * U * [0.14, 0.31, 0.43][i]) % 960;
    for (let a = x > 0 ? x - 960 : x; a < W; a += 960) {
      bg.drawImage(layer, a, 0);
      if (i === 1)
        for (const fall of falls) {
          const lip = 125 + Math.sin(fall) * 17;
          for (let j = 0; j < 34; j++) {
            box(
              bg,
              a + fall + ((j * 13) % 33),
              lip + ((j * 27 + t * 132) % 105),
              1,
              7 + (j % 16),
              "#92d8ff55",
            );
          }
        }
    }
  });
  const sky = skies[run.world];
  if (sky?.naturalWidth) {
    bg.globalAlpha = run.world === 0 ? 0.3 : 0.62;
    bg.drawImage(sky, -center * 0.52, -39, 820, 421);
    bg.globalAlpha = 1;
  }
  // Shift the sky and the weather as the route leaves the river.
  const weather = {
    orchard: ["#72468255", "#ffc4a5"],
    patrol: ["#9c233f55", "#ff7342"],
    steps: ["#254bae44", "#bce6ff"],
    chase: ["#40012077", "#fd506c"],
    garden: ["#09583955", "#bbff6c"],
    lift: ["#00496a66", "#75e5ff"],
    embers: ["#97390c55", "#ffbd66"],
  }[run.mode];
  if (weather) {
    box(bg, 0, 0, W, H, weather[0]);
    const rain = run.mode === "steps" || run.mode === "chase";
    for (let i = 0; i < 90; i++) {
      const x = (i * 197 + W - ((center * 2) % W) + Math.sin(i + t) * 11) % W;
      const y = (i * 51 + t * (rain ? 149 : 11)) % H;
      box(bg, x, y, rain ? 1 : 3, rain ? 10 : 2, weather[1] + "80");
    }
  }
  if (lastBeacon) lastBeacon.visible = !run.boss;
  if (run.phase === "won") {
    const dawn = bg.createLinearGradient(0, 0, 0, 300);
    dawn.addColorStop(0, "#cf46994a");
    dawn.addColorStop(1, "#ffb24ec4");
    bg.fillStyle = dawn;
    bg.fillRect(0, 0, W, H);
  }
  updateGuardian(run);
  // Dolly back just enough to keep two players in view.
  const distance = run.boss ? 15 : 13 + Math.max(0, lead - trail - 5) * 0.64;
  const height = Math.max(...run.players.filter(Boolean).map((p) => p.y), 0);
  cameraY += (Math.max(2.02, height * 0.67) - cameraY) * (1 - Math.exp(-dt * 6));
  const cy = cameraY;
  camera.position.set(center, cy + distance * 0.08, distance);
  camera.lookAt(center, cy, 0);
  camera.updateMatrixWorld();
  const point = new T.Vector3();
  const X = (x, y = 0) => W * 0.5 * (1 + point.set(x, y, 0).project(camera).x);
  const Y = (y) => H * 0.5 * (1 - point.set(center, y, 0).project(camera).y);
  illuminate(
    run.players.find((p) => p?.x === lead),
    t,
  );
  for (const s of run.stones) {
    meshes[s.id].scale.x = (s.end - s.x) / widths[s.id];
    meshes[s.id].visible = s.end > center - 13 && s.x < center + 13;
    meshes[s.id].position.set(s.x, s.y, 0);
  }
  run.players.forEach((p, i) => {
    lights[i].visible = !!p;
    wicks[i]?.animate(p, t);
    if (p) lights[i].position.set(p.x + 0.72 * p.face, p.y + 1.7, 0.16);
  });
  waterfalls(t);
  updateLights(run.players, center, t, run.stones);
  updateSurface(run, t, dt);
  lightScene();
  ink.clearRect(0, 0, W, H);
  for (let i = 0; i < 22; i++) {
    const x = ((((i * 113 - center * 18 + t * 3) % 740) + 740) % 740) - 50;
    const y = 235 + Math.sin(i * 6.67 - t * 0.32) * 22;
    aura(x, y, 66, "#9cd8ff11");
  }
  for (let i = 0; i < 22; i++) {
    const x = (((i * 193 - center * 17 + t * 5) % 700) + 700) % 700,
      y = 125 + Math.sin(t * 0.95 + i * 13) * 15 + ((i * 41) % 190);
    aura(x, y, 6, "#87ffcc55");
    rect(x, y, 1, 1, "#c4ffd8");
  }
  // Backlit dust moves more slowly than the camera and rises in the shafts.
  ink.save();
  ink.globalCompositeOperation = "lighter";
  for (let j = 1; j <= 200; j++) {
    const x =
      ((((j * 137.53 - center * (11 + (j % 7)) + Math.sin(t + j) * 8 + t * 2) % 700) + 700) % 700) - 30;
    const y = (j * 39.37 + Math.cos(t * 0.7 + j * 1.7) * 8 - t * (2 + (j % 5)) + 7000) % 280;
    const band = x / W - 0.52 * (1 - y / H) + 0.041 * Math.sin(center * 0.11);
    const power = Math.max(0, 1 - Math.abs(band - 0.205) * 5, 1 - Math.abs(band + 0.17) * 6);
    if (power <= 0) continue;
    const tint = band > 0 ? "#ffeab3" : "#b4eaff";
    ink.globalAlpha = (0.42 + 0.33 * Math.sin(j + t * 2)) * power;
    rect(x, y, j % 4 === 0 ? 2 : 1, j % 7 === 0 ? 2 : 1, tint);
    if (j % 4 === 0) aura(x, y, 6, tint + "9a");
  }
  ink.restore();
  for (const s of run.stones) {
    if (!meshes[s.id].visible) continue;
    const x = X(s.center, s.y),
      y = Y(s.y);
    if (s.kind === "lift") {
      const h = 3 + Math.cos(t * 6) * 2;
      aura(x, y + 22, 30, "#11dcff83");
      for (let j = 0; j < 5; j++)
        for (const sign of [-1, 1]) rect(x + j * sign * 2, y + 16 + h + j * 2, 3, 3, "#96fbff");
    }
    if (s.kind === "thorns") {
      aura(x, y, 36, "#f2005066");
      for (let i = -3; i <= 3; i++)
        for (let j = 0; j < 11; j++)
          rect(x + i * 8 - j / 2, y - 22 + j * 2, j + 1, 2, j < 3 ? "#ffd0dc" : "#f34261");
    }
    if (s.kind === "fire" || (s.kind === "goal" && !run.boss)) {
      if (rnd() < dt * 15) burst(s.center, s.y + 2.55, 1, "#ffdc88");
      flame(x, Y(s.y + 1.98), s.id > run.checkpoint && s.kind !== "goal", t);
      if (s.kind === "goal") aura(x, Y(s.y + 1.98), 105, "#ffb419bc");
    }
  }
  for (const s of run.sparks) {
    const x = X(s.x, s.y),
      y = Y(s.y) + Math.sin(s.x * 4 + t * 4) * 2;
    if (x < -20 || x > 660 || s.taken) continue;
    aura(x, y, 20, "#ff8700bd");
    for (let i = -5; i <= 5; i++)
      rect(
        x - 3 + Math.abs(i) * 0.6,
        y + i,
        7 - Math.abs(i) * 1.2,
        1,
        Math.abs(i) > 3 ? "#ffa81a" : "#ffef82",
      );
  }
  drawQuests(run, t, X, Y, rect, aura);
  if (!run.boss) {
    const guide = run.players.find((p) => p && p.x === lead);
    run.cages
      ?.filter((f) => f.dead)
      .forEach((f, i) => {
        const x = X(lead - (i + 1) * 0.72 * guide.face),
          y = Y(guide.y + 1.9 + 0.22 * Math.sin(t * 5 + i));
        aura(x, y, 20, "#ff9f16a0");
        rect(x - 2, y - 3, 5, 7, "#ffeb89");
      });
  }
  for (const p of run.players)
    if (p?.slash) {
      const u = 1 - p.slash / 0.21,
        heavy = p.combo === 3;
      ink.save();
      ink.translate(X(p.x, p.y), Y(p.y + 1));
      ink.scale(p.swing, p.combo === 2 ? -1 : 1);
      ink.globalAlpha = Math.min(1, p.slash * 18);
      const radius = (X(p.x + 1, p.y) - X(p.x, p.y)) * (heavy ? 3 : 2.45);
      for (const [color, width] of [
        ["#ff67106e", 14],
        ["#ffaf39", 6],
        ["#fffcd7", 2],
      ]) {
        ink.strokeStyle = color;
        ink.lineWidth = width;
        ink.beginPath();
        ink.arc(0, 0, radius, -1.3 + u * 1.65, -0.54 + u * 1.9);
        ink.stroke();
      }
      ink.restore();
    }
  drawDebris(ink, X, Y, dt);
  // Keep both faces readable when one runner overlaps the other's scarf.
  for (const p of run.players) if (p) scarf(p, X(p.x, p.y), Y(p.y + 1.08) + 20, t);
  run.players.forEach((p) => {
    if (!p) return;
    const neck = wicks[p.slot]?.neck;
    if (neck) head(p, X(neck.x, neck.y), Y(neck.y), t);
    else flame(X(p.x), Y(p.y + 1.44), p.slot, t);
    if (rnd() < dt * 42 || p.dash)
      burst(
        p.x - 0.25 * p.face,
        p.y + 1.66,
        p.dash ? 5 : Math.ceil(dt * 31),
        p.slot ? "#83fbff" : "#ffb020",
      );
  });
  for (let i = particles.length - 1; i >= 0; i--) {
    const a = particles[i];
    a.life -= dt;
    if (a.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    a.x += a.dx * dt;
    a.y += a.dy * dt;
    a.dy -= 5 * dt;
    const x = X(a.x, a.y),
      y = Y(a.y);
    aura(x, y, 5, a.color + "55");
    rect(x, y, 1 + a.life * 2.4, 1 + a.life * 2.4, a.color);
  }
  const shadow = ink.createLinearGradient(0, 272, 0, H);
  shadow.addColorStop(0, "#03091c00");
  shadow.addColorStop(1, "#030616ee");
  rect(0, 272, W, H - 272, shadow);
}
