import { test } from "node:test";
import assert from "node:assert/strict";
import { heroCards, left, nextPost, pace, stepsDone } from "../app/src/today.mjs";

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

test("heroCards: waiting and failed by date, else the earliest draft, else none", () => {
  assert.deepEqual(heroCards(cards).map(c => c.id), ["c", "b"]);
  assert.deepEqual(heroCards(cards.filter(c => c.id !== "b" && c.id !== "c")).map(c => c.id), ["e"]);
  assert.deepEqual(heroCards([{ status: "idea" }]), []);
});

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
