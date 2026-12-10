import { test } from "node:test";
import assert from "node:assert/strict";
import { freshProgress, left, nextPost, nextStep, pace, stepsDone } from "../app/src/today.mjs";

const T = { meta: "12:30", tiktok: "20:00" };
const cards = [ // sorted by date, as loadBoard hands them over
  { id: "f", status: "posted", date: "2026-12-08", times: T },
  { id: "g", status: "skipped", date: "2026-12-08", times: { meta: "23:00" } },
  { id: "a", status: "idea", date: "2026-12-09", times: T },
  { id: "c", status: "failed", date: "2026-12-10", times: { tiktok: "19:00" } },
  { id: "e", status: "draft", date: "2026-12-11", times: T },
  { id: "d", status: "draft", date: "2026-12-12", times: T },
  { id: "b", status: "waiting", date: "2026-12-13", times: T },
  { id: "h", status: "idea", date: "soon", times: T },
];

test("nextPost: soonest time ahead, skips posted, skipped, failed and unreadable dates, moves on within a day", () => {
  const now = new Date(2026, 11, 8, 22, 0);
  assert.equal(nextPost(cards, now).card.id, "a");
  assert.deepEqual(nextPost(cards, now).at, new Date(2026, 11, 9, 12, 30));
  assert.deepEqual(nextPost(cards, new Date(2026, 11, 9, 13, 0)).at, new Date(2026, 11, 9, 20, 0)); // 12:30 gone, TikTok still ahead
  assert.equal(nextPost([{ status: "idea", date: "2026-12-01", times: T }], now), null);
  assert.equal(nextPost([{ status: "failed", date: "2026-12-09", times: T }], now), null); // won't go out until retried
  assert.deepEqual(left(new Date(2026, 11, 9, 12, 30), now), { d: 0, h: 14, m: 30 });
  assert.deepEqual(left(new Date(2026, 11, 11, 23, 5), now), { d: 3, h: 1, m: 5 });
});

test("stepsDone follows the status", () => {
  assert.deepEqual(["idea", "waiting", "draft", "approved", "failed", "scheduled"].map(stepsDone), [0, 0, 1, 2, 2, 3]);
});

test("pace reads upload_log and cooldowns, and survives a state without them", () => {
  const now = new Date(2026, 11, 8, 22, 0);
  const blank = pace({}, now);
  assert.deepEqual([blank.used, blank.ok, blank.reason, blank.read], [0, true, "", []]);
  const full = pace({
    upload_log: { "2026-12-08": [{ card: "f", event: "meta" }, { card: "f", event: "tiktok" }] },
    cooldown_until: { tiktok: "2026-12-07T10:00:00" }, // over: the day limit is what blocks
    read_cooldown_until: { instagram: "2026-12-10T21:30:42" },
  }, now);
  assert.equal(full.used, 2);
  assert.equal(full.ok, false);
  assert.match(full.reason, /2 upload/);
  assert.deepEqual(full.read, [["instagram", "2026-12-10T21:30:42"]]);
  const cool = pace({ cooldown_until: { meta: "2026-12-09T08:00:00" }, read_cooldown_until: { tiktok: "2026-12-01T00:00:00" } }, now);
  assert.deepEqual([cool.ok, cool.used, cool.read], [false, 0, []]); // one platform cooling blocks; a past reading pause is gone
  assert.match(cool.reason, /meta 48/);
  assert.equal(pace(null, now).ok, true);
});

// ---- nextStep: one step, spec 5.6 order. Today is 2026-12-09 (Wed), 10:00 local.
const NOW = new Date(2026, 11, 9, 10, 0);
const ago = min => new Date(NOW - min * 6e4).toISOString();
const prog = min => ({ card: "p2", n: 2, total: 5, label: "x", paid: false, at: ago(min) });
const up = { meta: null, tiktok: null };
const ctx = (o = {}) => ({ progress: null, running: false, state: {}, now: NOW, ...o });
const card = (id, status, date, extra = {}) => ({ id, status, date, times: T, ...extra });

test("freshProgress: kept while running or under 15 minutes, else null", () => {
  assert.equal(freshProgress(prog(1), false, NOW).card, "p2");
  assert.equal(freshProgress(prog(16), false, NOW), null);
  assert.equal(freshProgress(prog(16), true, NOW).card, "p2");
  assert.equal(freshProgress(null, true, NOW), null);
});

test("freshProgress: our turn counts only its own writes; idle counts only writes after our turn ended", () => {
  // running: written at or after this turn's send
  assert.equal(freshProgress(prog(5), true, NOW, ago(5)).card, "p2");
  assert.equal(freshProgress(prog(6), true, NOW, ago(5)), null); // a leftover from an earlier run
  // idle: after our stop, crash or close, our own last write is not "another Claude"
  assert.equal(freshProgress(prog(3), false, NOW, ago(10), ago(2)), null);
  assert.equal(freshProgress(prog(1), false, NOW, ago(10), ago(2)).card, "p2"); // written after we ended: someone else
  assert.equal(freshProgress(prog(16), false, NOW, ago(30), ago(20)), null); // still stale after 15 minutes
});

test("nextStep working: fresh progress or running, names the card, locked only when someone else works", () => {
  const cs = [card("p1", "draft", "2026-12-09"), card("p2", "idea", "2026-12-09")];
  const a = nextStep(cs, ctx({ progress: prog(1) }));
  assert.deepEqual([a.kind, a.card.id, a.locked, a.send, a.code], ["working", "p2", true, "", ""]);
  assert.equal(nextStep(cs, ctx({ progress: prog(1), running: true })).locked, false);
  const b = nextStep(cs, ctx({ running: true }));
  assert.deepEqual([b.kind, b.card, b.locked], ["working", null, false]);
});

test("working beats draft; stale progress is ignored", () => {
  const cs = [card("p1", "draft", "2026-12-09")];
  assert.equal(nextStep(cs, ctx({ progress: prog(1) })).kind, "working");
  assert.equal(nextStep(cs, ctx({ progress: prog(16) })).kind, "draft");
});

test("after the app's own stop the top card isn't locked; a new turn ignores a leftover file", () => {
  const cs = [card("p1", "draft", "2026-12-09"), card("p2", "idea", "2026-12-09")];
  const stopped = nextStep(cs, ctx({ progress: prog(3), turnAt: ago(10), endedAt: ago(2) }));
  assert.deepEqual([stopped.kind, stopped.locked], ["draft", false]);
  const other = nextStep(cs, ctx({ progress: prog(1), turnAt: ago(10), endedAt: ago(2) }));
  assert.deepEqual([other.kind, other.locked], ["working", true]);
  const fresh = nextStep(cs, ctx({ progress: prog(3), running: true, turnAt: ago(1) }));
  assert.deepEqual([fresh.kind, fresh.card, fresh.progress, fresh.locked], ["working", null, null, false]);
});

test("draft: the oldest draft", () => {
  const s = nextStep([card("a", "idea", "2026-12-09"), card("d1", "draft", "2026-12-10"), card("d2", "draft", "2026-12-11")], ctx());
  assert.deepEqual([s.kind, s.card.id, s.send, s.code], ["draft", "d1", "", ""]);
});

test("upload: builtin opens Claude Code, helper sends a line; same filter as the session hook", () => {
  const cs = [card("far", "approved", "2026-12-30", { uploaded: up }), card("done", "approved", "2026-12-09", { uploaded: { meta: "x", tiktok: "y" } }),
    card("p5", "approved", "2026-12-12", { uploaded: up }), card("sch", "scheduled", "2026-12-09", { uploaded: up })];
  const s = nextStep(cs, ctx());
  assert.deepEqual([s.kind, s.card.id, s.send, s.code], ["upload", "p5", "", "/goat-schedule"]);
  const h = nextStep(cs, ctx({ state: { upload_browser: "helper" } }));
  assert.deepEqual([h.send, h.code], ["p5-ийг байршуул (goat-schedule)", ""]);
  assert.equal(nextStep([cs[0]], ctx()).kind, "done"); // 21 days out: not yet
});

test("failed: oldest failed dated today or earlier; a future one waits", () => {
  const s = nextStep([card("f1", "failed", "2026-12-08"), card("f2", "failed", "2026-12-09")], ctx());
  assert.deepEqual([s.kind, s.card.id, s.send, s.code], ["failed", "f1", "", ""]); // R17: «Дахин оролдох» is the app's own free move
  assert.notEqual(nextStep([card("f3", "failed", "2026-12-10")], ctx()).kind, "failed");
});

test("waiting: today's waiting card, no send", () => {
  const s = nextStep([card("w0", "waiting", "2026-12-08"), card("w1", "waiting", "2026-12-09")], ctx());
  assert.deepEqual([s.kind, s.card.id, s.send, s.code], ["waiting", "w1", "", ""]);
});

test("make picks today's idea, then within 3 days, else done", () => {
  const late = card("p0006", "idea", "2026-12-08"), today = card("p0007", "idea", "2026-12-09");
  assert.equal(nextStep([late, today], ctx()).card.id, "p0006"); // earliest due first
  const s = nextStep([today], ctx());
  assert.deepEqual([s.kind, s.send], ["make", "/goat-make p0007"]); // send text
  assert.equal(nextStep([card("n", "idea", "2026-12-12")], ctx()).kind, "make");
  const d = nextStep([card("n", "idea", "2026-12-13"), card("soon", "idea", "soon")], ctx());
  assert.deepEqual([d.kind, d.card.id, d.send], ["done", "n", "/goat-make n"]);
});

test("done: nothing left gives a null card and no send", () => {
  const s = nextStep([card("x", "posted", "2026-12-08")], ctx());
  assert.deepEqual([s.kind, s.card, s.send, s.locked], ["done", null, "", false]);
});
