import { realmAt, atBoss, passages } from "./chapters.js";

// Each chapter has a different sequence of encounters. Save only the route
// number. A deterministic seed rebuilds every jump on reload.
const patterns = [
  "meadow orchard steps embers patrol orchard lift steps patrol garden",
  "patrol meadow garden lift orchard embers steps garden patrol chase",
  "garden patrol steps lift chase orchard embers garden steps patrol",
  "steps lift patrol orchard steps chase garden lift embers garden",
  "embers orchard meadow chase patrol embers garden lift steps chase",
  "lift steps patrol garden orchard lift chase patrol embers lift",
  "orchard garden embers chase lift patrol orchard steps garden chase",
  "chase patrol orchard steps lift garden patrol chase embers steps",
  "garden lift patrol chase steps orchard lift garden chase patrol",
  "steps embers chase garden patrol lift steps patrol chase garden",
].map((row) => row.split(" "));
export function route(n) {
  const world = realmAt(n),
    chapter = Math.floor(n / passages) % 10;
  const mode = patterns[chapter][(n + world * 3) % 10];
  let seed = n + 128;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const stones = [],
    sparks = [],
    foes = [],
    gates = [],
    shards = [];
  let end = -6;
  for (let id = 0; id <= 22; id++) {
    const last = id === 22,
      camp = id === 7 || id === 14 || id === 21;
    const prev = stones[id - 1];
    const kind = last
      ? "goal"
      : camp
        ? "fire"
        : !id
          ? undefined
          : (id % 5 === 2 && mode === "lift") || (id === 10 && world > 0)
            ? "lift"
            : (mode === "garden" && id % 3 === 0) || (id === 12 && n > 1)
              ? "thorns"
              : undefined;
    const special = world >= 2 && [5, 13, 19].includes(id);
    const gap = !id
      ? 0
      : last
        ? 3
        : special
          ? world >= 3 && id === 19
            ? 11
            : 8.1
          : 2.35 + rand() * (n < 3 ? 1.15 : 1.94);
    const width = !id
      ? 12
      : last
        ? 18
        : camp
          ? 10
          : kind === "thorns"
            ? 15
            : (mode === "steps" ? 6 : mode === "chase" ? 10 : 7.4) + Math.floor(rand() * 4);
    const x = end + gap;
    const base =
      !id || camp || last || id === 20
        ? 0
        : special
          ? 0
          : mode === "steps"
            ? (id % 4) * 0.52
            : Math.round(rand() * 4) * 0.22;
    const s = { id, x, end: x + width, center: x + width / 2, base, y: base, kind };
    if (id) {
      const high = Math.max(base, prev.base);
      for (const f of [0.2, 0.5, 0.8])
        sparks.push({
          x: end + gap * f,
          y: high + 1.38 + Math.sin(Math.PI * f) * (special ? 2.5 : 1.52),
          taken: false,
        });
    }
    if ([4, 11, 18].includes(id)) shards.push({ x: s.center, y: s.y + 2.38, taken: false });
    if (world > 0 && [6, 16].includes(id))
      gates.push({ x: s.center, y: s.y, flare: world === 4 && id === 16, open: false });
    if (
      !kind &&
      !special &&
      ![0, 6, 16].includes(id) &&
      n > 0 &&
      (id % 3 === 1 || (mode === "patrol" && id % 2 === 0))
    ) {
      const flying = world >= 2 && rand() < 0.55;
      foes.push({
        home: s.center,
        x: s.center,
        y: s.y + 0.45,
        base: s.y,
        flying,
        dead: false,
        offset: rand() * 6,
      });
    }
    end = s.end;
    stones.push(s);
  }
  return {
    stones,
    sparks,
    shards,
    foes,
    gates,
    mode,
    goal: stones.at(-1).center,
    world,
    guardian: atBoss(n),
  };
}
