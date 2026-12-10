import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const run = (tmp, args) => spawnSync(process.execPath, ["scripts/cards.mjs", ...args], {env:{...process.env, GOAT_HOME:tmp}, encoding:"utf8"});
const withTmp = fn => { const tmp = mkdtempSync(join(tmpdir(), "goat-")); try { fn(tmp, join(tmp, "progress.json")); } finally { rmSync(tmp, {recursive:true, force:true}); } };

test("progress writes the file", () => withTmp((tmp, f) => {
  assert.equal(run(tmp, ["progress", "p0001", "3", "7", "Слайд зурж байна"]).status, 0);
  const j = JSON.parse(readFileSync(f, "utf8"));
  assert.deepEqual({...j, at: 0}, {card:"p0001", n:3, total:7, label:"Слайд зурж байна", paid:false, at:0});
  assert.ok(!isNaN(new Date(j.at)));
}));

test("--paid sets paid", () => withTmp((tmp, f) => {
  assert.equal(run(tmp, ["progress", "p0001", "3", "7", "Слайд зурж байна", "--paid"]).status, 0);
  assert.equal(JSON.parse(readFileSync(f, "utf8")).paid, true);
}));

test("--clear removes it", () => withTmp((tmp, f) => {
  run(tmp, ["progress", "p0001", "3", "7", "L"]);
  assert.equal(run(tmp, ["progress", "--clear"]).status, 0);
  assert.ok(!existsSync(f));
  assert.equal(run(tmp, ["progress", "--clear"]).status, 0);
}));

test("bad args exit 1", () => withTmp(tmp => {
  for (const a of [["p0001","x","7","L"], ["p0001","8","7","L"], []]) {
    const r = run(tmp, ["progress", ...a]);
    assert.equal(r.status, 1); assert.match(r.stderr, /usage: progress/);
  }
}));
