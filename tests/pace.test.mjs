import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { planSlots, checkPace, canUpload, logUpload, localToday } from "../scripts/lib/pace.mjs";

test("planSlots: 16 slots, 4 a week, crosses the year", () => {
  const s = planSlots({start:"2026-12-14", perWeek:4, events:["meta","tiktok"]});
  assert.equal(s.length, 16);
  assert.deepEqual(s.slice(0,4).map(x=>x.date), ["2026-12-14","2026-12-16","2026-12-18","2026-12-20"]);
  assert.deepEqual(s.slice(12).map(x=>x.date), ["2027-01-04","2027-01-06","2027-01-08","2027-01-10"]);
  assert.deepEqual(s[0].times, {meta:"12:30", tiktok:"20:00"});
  assert.deepEqual(checkPace(s), []);
});
test("planSlots: one event at 20:00; offsets for 5 a week", () => {
  const s = planSlots({start:"2026-12-14", weeks:1, perWeek:5, events:["tiktok"]});
  assert.deepEqual(s.map(x=>x.date), ["2026-12-14","2026-12-15","2026-12-17","2026-12-18","2026-12-20"]);
  assert.deepEqual(s[0].times, {tiktok:"20:00"});
});
test("planSlots refuses more than 7 a week", () => assert.throws(() => planSlots({start:"2026-12-14", perWeek:8, events:["meta"]}), /at most 7/));
test("checkPace flags 3 events on a day and a 3h gap", () => {
  assert.equal(checkPace([{date:"2026-12-14", times:{meta:"12:00", tiktok:"20:00"}}, {date:"2026-12-14", times:{meta:"21:00"}}]).length >= 1, true);
  assert.equal(checkPace([{date:"2026-12-15", times:{meta:"12:00", tiktok:"15:00"}}]).length, 1);
});
test("canUpload: 2 today → none left; cooldown blocks only its event", () => {
  const now = new Date(2026, 11, 7, 10, 0), today = localToday(now);
  const full = {upload_log: {[today]: [{}, {}]}};
  assert.deepEqual([canUpload(full, "meta", now).ok, canUpload(full, "meta", now).left], [false, 0]);
  const cd = {cooldown_until: {instagram: new Date(now.getTime() + 3600e3).toISOString()}};
  assert.equal(canUpload(cd, "meta", now).ok, false);
  assert.equal(canUpload(cd, "tiktok", now).ok, true);
  assert.equal(canUpload({cooldown_until: {instagram: new Date(now.getTime() - 1).toISOString()}}, "meta", now).ok, true);
});
test("canUpload fails closed on an unreadable cooldown", () => {
  const r = canUpload({cooldown_until: {meta: "garbage"}}, "meta", new Date(2026, 11, 7, 10));
  assert.equal(r.ok, false); assert.ok(r.reason);
});
test("checkPace reports a time that is not HH:MM", () =>
  assert.ok(checkPace([{date:"2026-12-15", times:{meta:"8pm"}}]).length >= 1));
test("logUpload uses the local date and does not mutate", () => {
  const st = {mode: "x"};
  const out = logUpload(st, {card: "p0001", event: "meta", publish_at: "2026-12-10T12:30"}, new Date(2026, 11, 7, 23, 30));
  assert.equal(out.upload_log["2026-12-07"].length, 1);
  assert.equal(st.upload_log, undefined);
  assert.deepEqual(out.upload_log["2026-12-07"][0], {card: "p0001", event: "meta", publish_at: "2026-12-10T12:30"});
});
test("logUpload does not log the same card and event twice in a day", () => {
  const at = new Date(2026, 11, 7, 10);
  const once = logUpload({}, {card: "p0001", event: "meta", publish_at: "x"}, at);
  assert.equal(logUpload(once, {card: "p0001", event: "meta", publish_at: "x"}, at).upload_log["2026-12-07"].length, 1);
  assert.equal(logUpload(once, {card: "p0001", event: "tiktok", publish_at: "y"}, at).upload_log["2026-12-07"].length, 2);
});

const run = (tmp, args) => spawnSync(process.execPath, ["scripts/cards.mjs", ...args], {env:{...process.env, GOAT_HOME:tmp}, encoding:"utf8"});
test("CLI: uploaded flow, can-upload, check-pace, plan-slots", () => {
  const tmp = mkdtempSync(join(tmpdir(), "goat-"));
  try {
    const f = join(tmp, "in.json");
    writeFileSync(f, JSON.stringify({platforms:["instagram","tiktok"], date:"2026-12-10", times:{meta:"12:30", tiktok:"20:00"}}));
    run(tmp, ["new", f]);
    writeFileSync(join(tmp, "state.json"), JSON.stringify({mode: "keep"}));
    for (const to of ["draft","approved"]) assert.equal(run(tmp, ["set","p0001",to,"--by","c"]).status, 0, to);
    assert.equal(run(tmp, ["uploaded","p0001","meta","2026-12-10T12:30","--by","claude"]).status, 0);
    assert.equal(JSON.parse(readFileSync(join(tmp,"posts/p0001/card.json"))).status, "approved");
    assert.equal(run(tmp, ["uploaded","p0001","tiktok","2026-12-10T20:00","--by","claude"]).status, 0);
    assert.equal(JSON.parse(readFileSync(join(tmp,"posts/p0001/card.json"))).status, "scheduled");
    const st = JSON.parse(readFileSync(join(tmp, "state.json")));
    assert.equal(st.mode, "keep");
    assert.equal(Object.values(st.upload_log).flat().length, 2);
    assert.equal(run(tmp, ["can-upload","meta"]).status, 1);
    assert.equal(run(tmp, ["uploaded","p0001","bogus","x","--by","c"]).status, 1);
    assert.equal(Object.values(JSON.parse(readFileSync(join(tmp, "state.json"))).upload_log).flat().length, 2);
    assert.equal(run(tmp, ["check-pace"]).status, 0);
    const p = run(tmp, ["plan-slots","--start","2026-12-14","--per-week","4","--events","meta,tiktok"]);
    assert.equal(JSON.parse(p.stdout).length, 16);
  } finally { rmSync(tmp, {recursive:true, force:true}); }
});
