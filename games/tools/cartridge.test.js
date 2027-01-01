import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  existsSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, create } from "./cartridge.mjs";
import { execFileSync } from "node:child_process";

function setup(t) {
  const base = mkdtempSync(join(tmpdir(), "deck-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const root = join(base, "games"),
    file = join(base, "console/public/games.json");
  mkdirSync(root);
  mkdirSync(join(base, "console/public/covers"), { recursive: true });
  writeFileSync(file, '{"games":[]}');
  return { root, file };
}
test("New cartridge has a working starter and validates its built page", (t) => {
  const { root, file } = setup(t);
  create(root, "test-run", "A & B <test>");
  assert.equal(check(root), 1);
  const html = readFileSync(join(root, "test-run/index.html"), "utf8");
  assert.match(html, /A &amp; B &lt;test&gt;/);
  execFileSync(process.execPath, ["--test", "test-run/rules.test.js"], {
    cwd: root,
  });
  assert.throws(() => check(root, true), /Missing build/);
  assert.throws(() => create(root, "test-run", "Another"), /already exists/);
  assert.equal(JSON.parse(readFileSync(file)).games.length, 1);
});
test("Unsafe IDs and failed checks leave the original library intact", (t) => {
  const { root, file } = setup(t);
  for (const id of ["../bad", "Bad path", "", "constructor"])
    assert.throws(() => create(root, id, "Title"));
  const old = '{"games":[{"id":"bad"}]}';
  writeFileSync(file, old);
  assert.throws(() => create(root, "try-it", "New game"), /Invalid metadata/);
  assert.equal(readFileSync(file, "utf8"), old);
  assert.ok(!existsSync(join(root, "try-it")));
  assert.ok(!existsSync(join(root, "../console/public/covers/try-it.svg")));
});
