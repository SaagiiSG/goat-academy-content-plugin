import { test } from "node:test";
import assert from "node:assert/strict";
import { num, parseResults, weekDays, weekIndex, weekStats } from "../app/src/weeks.mjs";

test("weekIndex counts 7-day windows from the plan start, across month and DST edges", () => {
  assert.equal(weekIndex("2026-12-09", "2026-12-09"), 0);
  assert.equal(weekIndex("2026-12-09", "2026-12-15"), 0);
  assert.equal(weekIndex("2026-12-09", "2026-12-16"), 1);
  assert.equal(weekIndex("2026-12-09", "2027-01-05"), 3);
  assert.equal(weekIndex("2026-12-09", "2026-12-08"), -1);
  assert.equal(weekIndex("2027-03-01", "2027-03-15"), 2); // spans the March DST change
  assert.equal(weekIndex("2026-12-09", "soon"), null);
  assert.deepEqual(weekDays("2026-12-30", 0), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"]);
});

test("num reads what platforms show and never guesses", () => {
  assert.equal(num("1,234"), 1234);
  assert.equal(num("1.2K"), 1200);
  assert.equal(num("3M"), 3000000);
  assert.equal(num(" 87 "), 87);
  assert.equal(num(""), null);
  assert.equal(num("n/a"), null);
  assert.equal(num(undefined), null);
});

test("parseResults keeps dated rows and leaves blanks null", () => {
  const md = [
    "# Results",
    "| date | platform | card id | format | idea id | hook | views 48h | views 7d | likes | comments | saves | notes |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    "| 2026-12-10 | tiktok | p0001 | Test-day | I-0004 | Which question? | 1.2K | 3,400 | 120 |  | 9 | ok |",
    "| 2026-12-10 | instagram | p0001 | Test-day | I-0004 | Which question? | 800 |  |  |  |  |  |",
  ].join("\n");
  assert.deepEqual(parseResults(md), [
    { date: "2026-12-10", platform: "tiktok", card: "p0001", views48: 1200, views7: 3400, likes: 120, comments: null, saves: 9 },
    { date: "2026-12-10", platform: "instagram", card: "p0001", views48: 800, views7: null, likes: null, comments: null, saves: null },
  ]);
});

test("weekStats sums per week, keeps unknown sums null and stops at this week", () => {
  const cards = [
    { date: "2026-12-09", status: "posted" }, { date: "2026-12-11", status: "approved" },
    { date: "2026-12-12", status: "skipped" }, { date: "2026-12-17", status: "idea" }, { date: "2026-12-30", status: "idea" },
  ];
  const results = [{ date: "2026-12-09", views48: 100, views7: null, likes: 5, comments: null, saves: null }];
  const rows = weekStats(cards, results, "2026-12-09", "2026-12-20");
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { i: 0, start: "2026-12-09", end: "2026-12-15", planned: 2, posted: 1, views48: 100, views7: null, likes: 5, comments: null, saves: null });
  assert.equal(rows[1].planned, 1);
  assert.equal(rows[1].views48, null);
  assert.deepEqual(weekStats([], [], "2026-12-09", "2026-12-20"), []);
});
