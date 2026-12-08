import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, existsSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rename } from "node:fs/promises";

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

import { updateCard, readCard, writeCard, writeState, readState, recordUpload, writeJsonAtomic } from "../scripts/cards.mjs";
import { applyStatus } from "../scripts/lib/card-core.mjs";
import { localToday } from "../scripts/lib/pace.mjs";
import { spawn } from "node:child_process";
import fsp from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { mock } from "node:test";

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

const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return localToday(d); };
test("move changes the date, refuses a full day and an uploaded card", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const mk = (o) => run(tmp, ["new", "-"], JSON.stringify({platforms:["instagram","tiktok"], media:"carousel", date:day(2), times:{meta:"12:30", tiktok:"20:00"}, ...o})).stdout.trim();
    const a = mk({}), b = mk({date:day(3)}), c = mk({date:day(4)});
    const m = run(tmp, ["move", a, day(5), "--by", "claude"]);
    assert.equal(m.status, 0, m.stderr);
    const card = JSON.parse(readFileSync(join(tmp, "posts", a, "card.json"), "utf8"));
    assert.equal(card.date, day(5)); assert.deepEqual(card.times, {meta:"12:30", tiktok:"20:00"});
    assert.match(card.history.at(-1), new RegExp(`moved: ${day(2)} → ${day(5)}`));
    // day 5 now holds 2 events: another card cannot join it
    const full = run(tmp, ["move", b, day(5), "--by", "claude"]);
    assert.equal(full.status, 1); assert.match(full.stderr, new RegExp(day(5)));
    assert.equal(JSON.parse(readFileSync(join(tmp, "posts", b, "card.json"), "utf8")).date, day(3));
    assert.equal(run(tmp, ["move", b, "13/12", "--by", "claude"]).status, 1);
    // uploaded card cannot move
    for (const s of ["draft", "approved"]) run(tmp, ["set", c, s, "--by", "claude"]);
    run(tmp, ["uploaded", c, "meta", `${day(4)}T12:30`, "--by", "claude"]);
    const up = run(tmp, ["move", c, day(12), "--by", "claude"]);
    assert.equal(up.status, 1); assert.match(up.stderr, /nothing uploaded yet/);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("move refuses today, a past day and a date that does not exist", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    run(tmp, ["new", "-"], JSON.stringify({platforms:["tiktok"], date:day(3), times:{tiktok:"20:00"}}));
    for (const d of [day(0), day(-1)]) {
      const r = run(tmp, ["move", "p0001", d, "--by", "claude"]);
      assert.equal(r.status, 1); assert.match(r.stderr, /move needs a future date/);
    }
    const bad = run(tmp, ["move", "p0001", `${Number(day(0).slice(0, 4)) + 1}-02-31`, "--by", "claude"]);
    assert.equal(bad.status, 1); assert.match(bad.stderr, /bad date/);
    assert.equal(run(tmp, ["move", "p0001", day(1), "--by", "claude"]).status, 0);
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

const readJson = (...p) => JSON.parse(readFileSync(join(...p), "utf8"));
const mkApproved = (tmp, o = {}) => {
  const id = run(tmp, ["new", "-"], JSON.stringify({platforms:["instagram","tiktok"], date:day(3), times:{meta:"12:30", tiktok:"20:00"}, ...o})).stdout.trim();
  for (const s of ["draft", "approved"]) run(tmp, ["set", id, s, "--by", "claude"]);
  return id;
};

test("updateCard leaves no tmp file behind when it refuses", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const now = new Date();
    run(tmp, ["new", "-"], JSON.stringify({platforms:["tiktok"]}));
    await assert.rejects(updateCard("p0001", tmp, c => applyStatus(c, "draft", {by:"a", now}), "idea",
      async () => writeCard(applyStatus(await readCard("p0001", tmp), "skipped", {by:"b", now}), tmp)), /stale/);
    assert.deepEqual(walk(tmp).filter(p => p.endsWith(".tmp")), []);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("uploaded logs first; a refused card write keeps the log and a repeat does not double-log", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const id = mkApproved(tmp), now = new Date(), today = localToday(now);
    // another writer lands between our read and our rename: the card write is refused
    const other = async () => { const c = await readCard(id, tmp); await writeCard({...c, history: [...c.history, "x"]}, tmp); };
    await assert.rejects(recordUpload(id, "meta", `${day(3)}T12:30`, {by:"claude", now}, tmp, other),
      /^Error: logged; card not updated: stale: .*\. Run uploaded again; do not upload again\.$/);
    assert.deepEqual(readJson(tmp, "state.json").upload_log[today], [{card:id, event:"meta", publish_at:`${day(3)}T12:30`}]);
    assert.equal(readJson(tmp, "posts", id, "card.json").uploaded.meta, null);
    const again = run(tmp, ["uploaded", id, "meta", `${day(3)}T12:30`, "--by", "claude"]);
    assert.equal(again.status, 0, again.stderr);
    assert.equal(readJson(tmp, "state.json").upload_log[today].length, 1);
    assert.equal(readJson(tmp, "posts", id, "card.json").uploaded.meta, `${day(3)}T12:30`);
    const t = run(tmp, ["uploaded", id, "tiktok", `${day(3)}T20:00`, "--by", "claude"]);
    assert.equal(t.status, 0, t.stderr);
    assert.equal(readJson(tmp, "state.json").upload_log[today].length, 2);
    assert.equal(readJson(tmp, "posts", id, "card.json").status, "scheduled");
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("uploaded refuses an idea card and logs nothing", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    run(tmp, ["new", "-"], JSON.stringify({platforms:["tiktok"], times:{tiktok:"20:00"}}));
    const r = run(tmp, ["uploaded", "p0001", "tiktok", "2026-12-10T20:00", "--by", "claude"]);
    assert.equal(r.status, 1); assert.match(r.stderr, /uploaded needs an approved card/);
    assert.equal(existsSync(join(tmp, "state.json")), false);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("set failed --clear-uploads only from scheduled, then Retry uploads everything again", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const id = mkApproved(tmp);
    const early = run(tmp, ["set", id, "failed", "--clear-uploads", "--by", "claude"]);
    assert.equal(early.status, 1); assert.match(early.stderr, /--clear-uploads needs a scheduled card/);
    assert.equal(run(tmp, ["set", id, "idea", "--clear-uploads", "--by", "claude"]).status, 1);
    run(tmp, ["uploaded", id, "meta", "a", "--by", "claude"]); run(tmp, ["uploaded", id, "tiktok", "b", "--by", "claude"]);
    const r = run(tmp, ["set", id, "failed", "--clear-uploads", "--by", "claude", "--note", "дээр нийтлэгдээгүй"]);
    assert.equal(r.status, 0, r.stderr);
    const c = readJson(tmp, "posts", id, "card.json");
    assert.equal(c.status, "failed"); assert.deepEqual(c.uploaded, {meta:null, tiktok:null});
    assert.match(c.history.at(-1), /uploads cleared/);
    assert.equal(run(tmp, ["set", id, "approved", "--by", "app"]).status, 0);
    assert.equal(run(tmp, ["uploaded", id, "meta", "c", "--by", "claude"]).status, 0);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("drop-event removes a not-uploaded event and schedules the rest", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const id = mkApproved(tmp, {platforms:["instagram","facebook","tiktok"]});
    run(tmp, ["uploaded", id, "tiktok", "b", "--by", "claude"]);
    const done = run(tmp, ["drop-event", id, "tiktok", "--by", "claude"]);
    assert.equal(done.status, 1); assert.match(done.stderr, /tiktok is already uploaded/);
    const r = run(tmp, ["drop-event", id, "meta", "--by", "claude", "--note", "цаг өнгөрсөн: meta"]);
    assert.equal(r.status, 0, r.stderr);
    const c = readJson(tmp, "posts", id, "card.json");
    assert.deepEqual(c.platforms, ["tiktok"]); assert.deepEqual(c.times, {tiktok:"20:00"}); assert.deepEqual(c.uploaded, {tiktok:"b"});
    assert.equal(c.status, "scheduled");
    assert.equal(run(tmp, ["drop-event", id, "tiktok", "--by", "claude"]).status, 1);
    assert.match(run(tmp, ["drop-event", id]).stderr, /usage: drop-event/);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("new and media refuse unknown or empty platforms", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    for (const platforms of [[], [" "], ["youtube"]]) {
      const r = run(tmp, ["new", "-"], JSON.stringify({platforms}));
      assert.equal(r.status, 1); assert.match(r.stderr, /needs at least one platform|unknown platform youtube/);
    }
    assert.equal(existsSync(join(tmp, "posts")) ? readdirSync(join(tmp, "posts")).length : 0, 0); // no id folder claimed
    run(tmp, ["new", "-"], JSON.stringify({platforms:[" instagram ", "tiktok"], times:{meta:"12:30", tiktok:"20:00", x:"1"}}));
    assert.deepEqual(readJson(tmp, "posts", "p0001", "card.json").times, {meta:"12:30", tiktok:"20:00"});
    const m = run(tmp, ["media", "p0001", "carousel", "--platforms", " , ", "--by", "claude"]);
    assert.equal(m.status, 1); assert.match(m.stderr, /needs at least one platform/);
    assert.equal(run(tmp, ["media", "p0001", "carousel", "--platforms", "instagram, facebook", "--by", "claude"]).status, 0);
    assert.deepEqual(readJson(tmp, "posts", "p0001", "card.json").platforms, ["instagram", "facebook"]);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("new calls in parallel never share an id", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const one = () => new Promise(res => {
      const p = spawn(process.execPath, ["scripts/cards.mjs", "new", "-"], {env:{...process.env, GOAT_HOME:tmp}});
      let out = ""; p.stdout.on("data", d => out += d); p.on("close", () => res(out.trim()));
      p.stdin.end(JSON.stringify({platforms:["tiktok"]}));
    });
    const ids = await Promise.all(Array.from({length: 6}, one));
    assert.equal(new Set(ids).size, 6, ids.join(","));
    for (const id of ids) assert.equal(readJson(tmp, "posts", id, "card.json").id, id);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("writeJsonAtomic retries a busy rename, then gives up and leaves no tmp", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  const real = fsp.rename;
  try {
    let calls = 0;
    mock.method(fsp, "rename", async (a, b) => { if (++calls <= 2) throw Object.assign(new Error("busy"), {code: "EBUSY"}); return real(a, b); });
    syncBuiltinESMExports();
    await writeJsonAtomic(join(tmp, "a.json"), {a: 1});
    assert.equal(calls, 3); assert.deepEqual(readJson(tmp, "a.json"), {a: 1});
    calls = 0;
    mock.method(fsp, "rename", async () => { calls++; throw Object.assign(new Error("locked"), {code: "EPERM"}); });
    syncBuiltinESMExports();
    await assert.rejects(writeJsonAtomic(join(tmp, "b.json"), {b: 1}), /locked/);
    assert.equal(calls, 4);
    assert.deepEqual(walk(tmp).filter(p => p.endsWith(".tmp")), []);
  } finally { mock.restoreAll(); syncBuiltinESMExports(); rmSync(tmp, {recursive:true, force:true}); }
});

test("a second uploaded for the same event exits 1 and changes nothing", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const id = mkApproved(tmp);
    assert.equal(run(tmp, ["uploaded", id, "meta", `${day(3)}T12:30`, "--by", "claude"]).status, 0);
    const log = readFileSync(join(tmp, "state.json"), "utf8"), card = readFileSync(join(tmp, "posts", id, "card.json"), "utf8");
    const r = run(tmp, ["uploaded", id, "meta", `${day(3)}T13:00`, "--by", "claude"]);
    assert.equal(r.status, 1); assert.match(r.stderr, /meta is already uploaded/);
    assert.equal(readFileSync(join(tmp, "state.json"), "utf8"), log);
    assert.equal(readFileSync(join(tmp, "posts", id, "card.json"), "utf8"), card);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});

test("a rename retry re-checks staleness and does not overwrite", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const id = mkApproved(tmp), file = join(tmp, "posts", id, "card.json");
    const before = await readCard(id, tmp);
    const check = async () => { if ((await readCard(id, tmp)).history.length !== before.history.length) throw new Error("stale: card moved"); };
    let n = 0;
    const flaky = async (a, b) => { if (!n++) { await writeCard({...before, history: [...before.history, "x"]}, tmp); throw Object.assign(new Error("locked"), {code: "EPERM"}); } return rename(a, b); };
    await assert.rejects(writeJsonAtomic(file, {...before, hook_a: "mine"}, check, flaky), /stale/);
    assert.equal((await readCard(id, tmp)).hook_a, before.hook_a);
    assert.deepEqual(walk(tmp).filter(p => p.endsWith(".tmp")), []);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});
