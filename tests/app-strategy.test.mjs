import { test } from "node:test";
import assert from "node:assert/strict";
import { evidence, groups } from "../app/src/strategy.mjs";

const cards = [
  { id: "a", avatar: "x", angle: 1 },
  { id: "b", avatar: "y ", angle: 2 },
  { id: "c", avatar: "y", angle: 2 },
  { id: "d", avatar: null, angle: 0 },
];

test("groups counts distinct values, most first, and drops blanks", () => {
  assert.deepEqual(groups(cards, c => c.avatar).map(([k, cs]) => [k, cs.map(c => c.id)]), [["y", ["b", "c"]], ["x", ["a"]]]);
  assert.deepEqual(groups(cards, c => c.angle).map(([k]) => k), ["2", "1", "0"]); // angle 0 (Бусад) is a group
  assert.deepEqual(groups([], c => c.avatar), []);
});

test("evidence is shown as written, and 'unknown' or missing means none", () => {
  assert.equal(evidence("2 accounts, 5 posts, 5.4x to 10.5x"), "2 accounts, 5 posts, 5.4x to 10.5x");
  assert.equal(evidence("Unknown"), "");
  assert.equal(evidence(undefined), "");
});
