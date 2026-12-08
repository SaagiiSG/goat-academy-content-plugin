import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { scoreAccounts, num } = createRequire(import.meta.url)("../skills/goat-viral-format/scripts/score.js");

const posts = (views, extra = {}) => views.map((v, i) => ({ url: `u${i}`, views: v, young: false, ...extra }));
const base = { platform: "instagram", account: "a", followers: 5000 };

test("pinned posts leave the median and never win", () => {
  const acc = { ...base, posts: [...posts(Array(8).fill(1000)), ...posts(Array(9).fill(50000), { pinned: true })] };
  const r = scoreAccounts([acc]);
  assert.equal(r.accounts[0].usual_views, 1000);
  assert.equal(r.viral.length, 0);
  const p = r.accounts[0].posts[8];
  assert.equal(p.excluded, "pinned"); assert.equal(p.outlier, null); assert.equal(p.viral, false);
});

test("pinned null counts as not pinned", () => {
  const r = scoreAccounts([{ ...base, posts: [...posts(Array(8).fill(1000), { pinned: null }), { url: "w", views: 5000, pinned: null }] }]);
  assert.equal(r.viral.length, 1);
});

test("a 5x non-pinned post is viral", () => {
  const r = scoreAccounts([{ ...base, posts: posts([...Array(8).fill(1000), 5000]) }]);
  assert.equal(r.viral.length, 1);
  assert.equal(r.viral[0].outlier, 5);
});

test("young comes from date", () => {
  const acc = { ...base, posts: [...posts(Array(8).fill(1000)), { url: "y", views: 9000, date: "2026-12-05" }, { url: "o", views: 1000, date: "2026-11-01" }] };
  const r = scoreAccounts([acc], { now: new Date("2026-12-07T12:00:00Z") });
  const [young, old] = r.accounts[0].posts.slice(8);
  assert.equal(young.young, true); assert.equal(young.outlier, null);
  assert.equal(old.young, false);
  assert.equal(r.viral.length, 0);
});

test("number strings", () => {
  assert.equal(num("1,2 млн"), 1200000); assert.equal(num("12.3K"), 12300);
  assert.equal(num("6,953"), 6953); assert.equal(num("85.8K"), 85800);
});

test("unknown followers are never small", () => {
  const r = scoreAccounts([{ ...base, followers: null, posts: posts([...Array(8).fill(1000), 5000]) }]);
  assert.equal(r.accounts[0].small_account, false);
  assert.equal(r.viral.length, 0);
});

test("object input keeps stopped and errors", () => {
  const r = scoreAccounts({ accounts: [], stopped: "instagram blocked at @x", errors: ["e"] });
  assert.equal(r.stopped, "instagram blocked at @x");
  assert.deepEqual(r.errors, ["e"]);
});

test("ads never win and leave the median", () => {
  const acc = { ...base, posts: [...posts(Array(8).fill(1000)), { url: "ad", views: 50000, young: false, caption: "New drop #ad" }] };
  const r = scoreAccounts([acc]);
  const ad = r.accounts[0].posts[8];
  assert.equal(r.viral.length, 0); assert.equal(r.accounts[0].usual_views, 1000);
  assert.equal(ad.excluded, "ad"); assert.equal(ad.outlier, null); assert.equal(ad.viral, false);
  const f = scoreAccounts([{ ...base, posts: [...posts(Array(8).fill(1000)), { url: "f", views: 50000, young: false, ad: true }] }]);
  assert.equal(f.viral.length, 0);
});
