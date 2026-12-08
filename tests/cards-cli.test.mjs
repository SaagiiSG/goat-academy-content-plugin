import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, existsSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const run = (tmp, args, input) => spawnSync(process.execPath, ["scripts/cards.mjs", ...args], {env:{...process.env, GOAT_HOME:tmp}, input, encoding:"utf8"});
const walk = (d) => readdirSync(d, {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);

test("new, set, list, no tmp files left", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const f = join(tmp, "in.json");
    writeFileSync(f, JSON.stringify({platforms:["instagram"], media:"carousel", hook_a:"H", date:"2026-12-10"}));
    assert.equal(run(tmp, ["new", f]).stdout.trim(), "p0001");
    assert.equal(run(tmp, ["new", "-"], JSON.stringify({platforms:["tiktok"]})).stdout.trim(), "p0002");
    for (const id of ["p0001","p0002"]) assert.ok(existsSync(join(tmp, "posts", id, "card.json")));
    const bad = run(tmp, ["set", "p0001", "posted", "--by", "claude"]);
    assert.equal(bad.status, 1); assert.match(bad.stderr, /bad transition/);
    assert.equal(run(tmp, ["set", "p0001", "draft", "--by", "claude", "--expect", "idea"]).status, 0);
    const l = run(tmp, ["list", "--status", "draft"]);
    assert.equal(l.stdout.trim(), 'p0001 2026-12-10 draft carousel "H"');
    assert.match(run(tmp, ["board"]).stdout, /Санаа 1/);
    assert.deepEqual(walk(tmp).filter(p => p.endsWith(".tmp")), []);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});
