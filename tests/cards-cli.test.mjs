import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, existsSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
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

import { updateCard, readCard, writeCard, writeState, readState } from "../scripts/cards.mjs";
import { applyStatus } from "../scripts/lib/card-core.mjs";

test("flag without a value exits 1", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    for (const args of [["set","p0001","draft","--by"], ["set","p0001","draft","--by","--note","x"]]) {
      const r = run(tmp, args);
      assert.equal(r.status, 1); assert.match(r.stderr, /--by needs a value/);
    }
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("updateCard refuses a change that landed between read and write", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const now = new Date();
    run(tmp, ["new", "-"], JSON.stringify({platforms:["tiktok"]}));
    await assert.rejects(
      updateCard("p0001", tmp, c => applyStatus(c, "draft", {by:"a", now}), "idea",
        async () => writeCard(applyStatus(await readCard("p0001", tmp), "waiting", {by:"b", now, waitingOn:"?"}), tmp)),
      /stale: card is waiting, expected idea/);
    assert.equal((await readCard("p0001", tmp)).status, "waiting");
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("corrupt state.json throws and is not overwritten", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    assert.deepEqual(await readState(tmp), {});
    writeFileSync(join(tmp, "state.json"), "{oops");
    await assert.rejects(readState(tmp), /state\.json unreadable/);
    await assert.rejects(writeState({a:1}, tmp), /state\.json unreadable/);
    assert.equal(readFileSync(join(tmp, "state.json"), "utf8"), "{oops");
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});
