import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const read = (path) => readFileSync(path, "utf8");
const json = (value) => JSON.stringify(value, null, 2) + "\n";
const publicDir = (root) => resolve(root, "../console/public");
const registry = (root) => join(publicDir(root), "games.json");
const valid = (id) =>
  /^[a-z][a-z0-9-]{0,39}$/.test(id || "") &&
  !["constructor", "prototype"].includes(id);
const ports = new Set(["splotch", "fjordrush", "rolling", "gforce", "aurelia"]);

export function check(root, built = false) {
  const { games } = JSON.parse(read(registry(root)));
  const seen = new Set();
  for (const game of games) {
    const { id, url, cover, title, profile, maxPlayers } = game;
    assert(valid(id) && !seen.has(id), "Invalid or duplicate game ID " + id);
    seen.add(id);
    assert(
      title?.trim() &&
        profile &&
        Number.isInteger(maxPlayers) &&
        maxPlayers > 0,
      "Invalid metadata for " + id,
    );
    assert(
      /^covers\/[\w.-]+$/.test(cover) &&
        existsSync(join(publicDir(root), cover)),
      "Missing cover for " + id,
    );
    if (url.startsWith("https://")) {
      new URL(url);
      continue;
    }
    const [, dir, query] =
      /^games\/([\w-]+)\/index\.html(?:\?game=([\w-]+))?$/.exec(url) || [];
    assert(
      dir && (dir === "studio" ? query === id : !query),
      "Invalid local route for " + id,
    );
    if (built)
      assert(
        existsSync(join(publicDir(root), url.split("?")[0])),
        "Missing build for " + id,
      );
    if (ports.has(id)) {
      assert.equal(dir, id);
      continue;
    }
    assert(
      existsSync(join(root, dir, "index.html")),
      "Missing entry point for " + id,
    );
  }
  for (const dir of readdirSync(root)) {
    const file = join(root, dir, "cartridge.json");
    if (!existsSync(file)) continue;
    const { id, profile, maxPlayers, buttons } = JSON.parse(read(file));
    const entry = games.find((g) => g.id === dir);
    assert(
      entry &&
        id === dir &&
        entry.url === "games/" + id + "/index.html" &&
        entry.profile === profile &&
        entry.maxPlayers === maxPlayers,
      "Manifest mismatch for " + dir,
    );
    assert(
      buttons?.a &&
        Object.entries(buttons).every(
          ([k, v]) => /^[abxy]$/.test(k) && typeof v === "string" && v.trim(),
        ),
      "Invalid classic controls for " + dir,
    );
  }
  return seen.size;
}

export function create(root, id, title) {
  assert(
    valid(id) &&
      title?.trim() &&
      title.length <= 48 &&
      !/[\x00-\x1f]/.test(title),
    'Use game:new -- short-id "Game title"',
  );
  const file = registry(root),
    original = read(file),
    catalog = JSON.parse(original);
  const dir = join(root, id),
    cover = "covers/" + id + ".svg",
    art = join(publicDir(root), cover);
  assert(
    !catalog.games.some((g) => g.id === id || g.cover === cover) &&
      !existsSync(dir) &&
      !existsSync(art),
    "Game or cover already exists",
  );
  const fields = { id, profile: "classic", maxPlayers: 1 };
  catalog.games.push({
    ...fields,
    title,
    cover,
    tagline: "Timing challenge",
    url: "games/" + id + "/index.html",
  });
  const escaped = title
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  const templates = join(import.meta.dirname, "starter");
  mkdirSync(dir);
  let wroteCover = false,
    changed = false;
  try {
    for (const name of readdirSync(templates).filter((n) =>
      n.endsWith(".txt"),
    )) {
      const source = read(join(templates, name))
        .replaceAll("__ID__", id)
        .replaceAll("__TITLE__", () => escaped);
      writeFileSync(join(dir, name.slice(0, -4)), source, { flag: "wx" });
    }
    writeFileSync(
      join(dir, "cartridge.json"),
      json({ ...fields, buttons: { a: "Stop" } }),
    );
    writeFileSync(
      art,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><rect width="600" height="800" fill="#081d2b"/><circle cx="300" cy="340" r="176" fill="none" stroke="#7dfad3" stroke-width="30"/><path stroke="#ffad46" stroke-width="26" d="M300 80v360"/><text x="300" y="685" text-anchor="middle" font-family="sans-serif" font-size="${Math.min(58, 850 / title.length)}" fill="white">${escaped}</text></svg>\n`,
      { flag: "wx" },
    );
    wroteCover = true;
    changed = true;
    writeFileSync(file, json(catalog));
    check(root);
  } catch (error) {
    if (changed) writeFileSync(file, original);
    if (wroteCover) rmSync(art);
    rmSync(dir, { recursive: true });
    throw error;
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const root = resolve(import.meta.dirname, "..");
  const [command, id, ...words] = process.argv.slice(2);
  if (command === "new") {
    create(root, id, words.join(" ").trim());
    console.log(
      "Created games/" + id + ". Run npm run dev and open /" + id + "/",
    );
  } else if (command === "check")
    console.log(check(root, id === "--built") + " cartridges checked");
  else throw new Error("Expected new or check");
}
