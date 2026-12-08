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

test("media command changes media and platforms, refuses adding an event", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    run(tmp, ["new", "-"], JSON.stringify({platforms:["instagram","tiktok"], media:"video-ai", times:{meta:"12:30", tiktok:"20:00"}}));
    assert.equal(run(tmp, ["media", "p0001", "carousel", "--platforms", "instagram", "--by", "claude", "--note", "no budget"]).status, 0);
    const c = JSON.parse(readFileSync(join(tmp, "posts", "p0001", "card.json"), "utf8"));
    assert.equal(c.media, "carousel"); assert.deepEqual(c.uploaded, {meta: null}); assert.deepEqual(c.times, {meta:"12:30"});
    const bad = run(tmp, ["media", "p0001", "carousel", "--platforms", "tiktok", "--by", "claude"]);
    assert.equal(bad.status, 1); assert.match(bad.stderr, /cannot add event tiktok/);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("move changes the date, refuses a full day and an uploaded card", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const mk = (o) => run(tmp, ["new", "-"], JSON.stringify({platforms:["instagram","tiktok"], media:"carousel", date:"2026-12-10", times:{meta:"12:30", tiktok:"20:00"}, ...o})).stdout.trim();
    const a = mk({}), b = mk({date:"2026-12-11"}), c = mk({date:"2026-12-12"});
    const m = run(tmp, ["move", a, "2026-12-13", "--by", "claude"]);
    assert.equal(m.status, 0, m.stderr);
    const card = JSON.parse(readFileSync(join(tmp, "posts", a, "card.json"), "utf8"));
    assert.equal(card.date, "2026-12-13"); assert.deepEqual(card.times, {meta:"12:30", tiktok:"20:00"});
    assert.match(card.history.at(-1), /moved: 2026-12-10 → 2026-12-13/);
    // day 13 now holds 2 events: another card cannot join it
    const full = run(tmp, ["move", b, "2026-12-13", "--by", "claude"]);
    assert.equal(full.status, 1); assert.match(full.stderr, /2026-12-13/);
    assert.equal(JSON.parse(readFileSync(join(tmp, "posts", b, "card.json"), "utf8")).date, "2026-12-11");
    assert.equal(run(tmp, ["move", b, "13/12", "--by", "claude"]).status, 1);
    // uploaded card cannot move
    for (const s of ["draft", "approved"]) run(tmp, ["set", c, s, "--by", "claude"]);
    run(tmp, ["uploaded", c, "meta", "2026-12-12T12:30", "--by", "claude"]);
    const up = run(tmp, ["move", c, "2026-12-20", "--by", "claude"]);
    assert.equal(up.status, 1); assert.match(up.stderr, /nothing uploaded yet/);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("step records setup steps, keeps other keys, rejects unknown keys", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    writeFileSync(join(tmp, "state.json"), JSON.stringify({mode: "learning"}));
    assert.equal(run(tmp, ["step", "business"]).status, 0);
    assert.equal(run(tmp, ["step", "logins", "--skipped"]).status, 0);
    const s = JSON.parse(readFileSync(join(tmp, "state.json"), "utf8"));
    assert.equal(s.mode, "learning");
    assert.match(s.setup_steps.business, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(s.setup_steps.logins, "skipped");
    const bad = run(tmp, ["step", "bogus"]);
    assert.equal(bad.status, 1);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});
