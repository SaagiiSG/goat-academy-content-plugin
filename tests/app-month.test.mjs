import { test } from "node:test";
import assert from "node:assert/strict";
import { monthGrid, pickDefault } from "../app/src/month.mjs";

test("monthGrid keeps plan-dated live cards and slims weekdays with no post", () => {
  const cards = [
    { id: "a", date: "2026-12-09", status: "idea" }, // Wed, week 0
    { id: "b", date: "2026-12-18", status: "waiting" }, // Fri, week 1
    { id: "c", date: "2026-12-10", status: "skipped" }, // Thu, dropped
    { id: "d", date: "2026-12-01", status: "posted" }, // before the plan
    { id: "e", date: 20261209, status: "idea" }, // odd field
  ];
  const g = monthGrid("2026-12-09", "2026-12-22", cards);
  assert.equal(g.weeks.length, 2);
  assert.equal(g.weeks[1][6], "2026-12-22");
  assert.deepEqual(Object.keys(g.byDate), ["2026-12-09", "2026-12-18"]);
  assert.deepEqual(g.slim, [false, true, false, true, true, true, true]);
  assert.deepEqual(monthGrid("2026-12-09", "2026-12-15", []).slim, Array(7).fill(false));
  assert.equal(monthGrid("2026-12-09", "", []).weeks.length, 4); // unreadable end: 4 weeks
});

test("pickDefault prefers waiting, then the next post, then the first", () => {
  const list = [{ id: "a", date: "2026-12-09", status: "idea" }, { id: "b", date: "2026-12-20", status: "idea" }];
  assert.equal(pickDefault([...list, { id: "w", date: "2026-12-30", status: "waiting" }], "2026-12-15").id, "w");
  assert.equal(pickDefault(list, "2026-12-15").id, "b");
  assert.equal(pickDefault(list, "2027-02-01").id, "a");
  assert.equal(pickDefault([], "2027-02-01"), undefined);
});
