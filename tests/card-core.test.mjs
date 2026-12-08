import test from "node:test";
import assert from "node:assert/strict";
import { newCard, applyStatus, eventsFor, markUploaded, changeMedia, boardSummary, columnOf, historyLine, STATUSES, TRANSITIONS, COLUMNS } from "../scripts/lib/card-core.mjs";

const now = new Date(2026, 11, 7, 14, 3);

test("idea→draft appends history and does not mutate", () => {
  const c = newCard({platforms:["instagram"], media:"carousel", hook_a:"H"}, {id:"p0001", by:"claude", now});
  const d = applyStatus(c, "draft", {by:"claude", now});
  assert.equal(c.status, "idea"); assert.equal(d.status, "draft");
  assert.equal(c.history.length, 1);
  assert.equal(c.history[0], "2026-12-07 14:03 · claude · new → idea");
  assert.equal(d.history.at(-1), "2026-12-07 14:03 · claude · idea → draft");
  assert.deepEqual(c.uploaded, {meta: null});
  assert.equal(c.waiting_on, null);
});
test("bad transition throws", () => assert.throws(() => applyStatus(newCard({platforms:["tiktok"]},{id:"p1",by:"claude",now}), "posted", {by:"claude",now}), /bad transition idea→posted/));
test("waiting needs waitingOn and leaving clears it", () => {
  const c = newCard({platforms:["tiktok"]},{id:"p1",by:"claude",now});
  assert.throws(() => applyStatus(c, "waiting", {by:"claude",now}), /waiting needs waitingOn/);
  const w = applyStatus(c, "waiting", {by:"claude",now,waitingOn:"Түүх?",note:"q"});
  assert.equal(w.waiting_on, "Түүх?");
  assert.equal(w.history.at(-1), "2026-12-07 14:03 · claude · idea → waiting · q");
  assert.equal(applyStatus(w, "idea", {by:"x",now}).waiting_on, null);
});
test("applyStatus rejects a stale expectedFrom", () => {
  const c = applyStatus(newCard({platforms:["tiktok"]},{id:"p1",by:"claude",now}), "draft", {by:"claude",now});
  assert.throws(() => applyStatus(c, "approved", {by:"x",now,expectedFrom:"idea"}), /stale: card is draft, expected idea/);
});
test("eventsFor groups instagram+facebook as meta", () => {
  assert.deepEqual(eventsFor(["tiktok","facebook","instagram"]), ["meta","tiktok"]);
  assert.deepEqual(eventsFor(["facebook"]), ["meta"]);
});
test("markUploaded schedules only after every event", () => {
  let c = newCard({platforms:["instagram","tiktok"]},{id:"p1",by:"claude",now});
  c = applyStatus(applyStatus(c, "draft", {by:"c",now}), "approved", {by:"c",now});
  c = markUploaded(c, "meta", "2026-12-10T12:30", {by:"c",now});
  assert.equal(c.status, "approved");
  c = markUploaded(c, "tiktok", "2026-12-10T20:00", {by:"c",now});
  assert.equal(c.status, "scheduled");
  assert.equal(c.uploaded.meta, "2026-12-10T12:30");
});
test("boardSummary counts columns and lists waiting questions", () => {
  const a = newCard({platforms:["tiktok"]},{id:"p0001",by:"c",now});
  const b = applyStatus(newCard({platforms:["tiktok"], date:"2026-12-10"},{id:"p0002",by:"c",now}), "waiting", {by:"c",now,waitingOn:"Түүх?"});
  const s = boardSummary([a, b]);
  assert.match(s, /Санаа 1/); assert.match(s, /Таныг хүлээж 1/); assert.match(s, /p0002 · 2026-12-10 · Түүх\?/);
});
test("columnOf, constants", () => {
  assert.equal(columnOf({status:"failed"}), "waiting");
  assert.equal(columnOf({status:"skipped"}), null);
  assert.equal(STATUSES.length, 8); assert.deepEqual(TRANSITIONS.posted, []); assert.equal(COLUMNS.length, 6);
  assert.equal(historyLine(now, "a", "x", "y"), "2026-12-07 14:03 · a · x → y");
});

test("markUploaded rejects unknown event and empty publishAt", () => {
  const c = newCard({platforms:["tiktok"]},{id:"p1",by:"c",now});
  assert.throws(() => markUploaded(c, "meta", "x", {by:"c",now}), /unknown event meta/);
  assert.throws(() => markUploaded(c, "tiktok", "", {by:"c",now}), /publishAt needed/);
});

test("changeMedia drops tiktok so the card can still be scheduled", () => {
  let c = newCard({platforms:["instagram","tiktok"], media:"video-member", times:{meta:"12:30", tiktok:"20:00"}}, {id:"p1",by:"claude",now});
  c = applyStatus(c, "draft", {by:"claude",now});
  const m = changeMedia(c, "carousel", ["instagram","facebook"], {by:"claude", now, note:"no clip"});
  assert.equal(c.media, "video-member");
  assert.deepEqual(m.uploaded, {meta: null}); assert.deepEqual(m.times, {meta:"12:30"});
  assert.equal(m.history.at(-1), "2026-12-07 14:03 · claude · draft → draft · media: video-member → carousel; platforms: instagram,facebook · no clip");
  const a = applyStatus(m, "approved", {by:"x",now});
  assert.equal(markUploaded(a, "meta", "2026-12-10T12:30", {by:"x",now}).status, "scheduled");
  assert.throws(() => changeMedia(a, "carousel", ["instagram"], {by:"x",now}), /media change needs idea, draft or waiting/);
  assert.throws(() => changeMedia(m, "carousel", ["instagram","tiktok"], {by:"x",now}), /cannot add event tiktok/);
  assert.throws(() => changeMedia(m, "reel", ["instagram"], {by:"x",now}), /unknown media reel/);
});

import { dropEvent, clearUploads, moveCard } from "../scripts/lib/card-core.mjs";
const approved = (o = {}) => applyStatus(applyStatus(newCard({platforms:["instagram","facebook","tiktok"], times:{meta:"12:30", tiktok:"20:00"}, ...o}, {id:"p1",by:"c",now}), "draft", {by:"c",now}), "approved", {by:"c",now});

test("markUploaded refuses a card that is not approved", () => {
  const c = newCard({platforms:["tiktok"]},{id:"p1",by:"c",now});
  assert.throws(() => markUploaded(c, "tiktok", "2026-12-10T20:00", {by:"c",now}), /uploaded needs an approved card/);
});

test("newCard trims and checks platforms, keeps times only for its events", () => {
  const c = newCard({platforms:[" instagram", "facebook "], times:{meta:"12:30", tiktok:"20:00"}}, {id:"p1",by:"c",now});
  assert.deepEqual(c.platforms, ["instagram","facebook"]);
  assert.deepEqual(c.times, {meta:"12:30"}); assert.deepEqual(c.uploaded, {meta:null});
  assert.throws(() => newCard({platforms:["youtube"]}, {id:"p1",by:"c",now}), /unknown platform youtube/);
  for (const platforms of [[], [" ", ""], undefined]) assert.throws(() => newCard({platforms}, {id:"p1",by:"c",now}), /needs at least one platform/);
});

test("changeMedia trims and checks platforms", () => {
  const c = newCard({platforms:["instagram","tiktok"], times:{meta:"12:30", tiktok:"20:00"}}, {id:"p1",by:"c",now});
  assert.deepEqual(changeMedia(c, "carousel", ["instagram ", " "], {by:"c",now}).platforms, ["instagram"]);
  assert.throws(() => changeMedia(c, "carousel", [" "], {by:"c",now}), /needs at least one platform/);
  assert.throws(() => changeMedia(c, "carousel", ["insta"], {by:"c",now}), /unknown platform insta/);
});

test("dropEvent removes a not-uploaded event and schedules when the rest is up", () => {
  const up = markUploaded(approved(), "tiktok", "2026-12-10T20:00", {by:"c",now});
  const d = dropEvent(up, "meta", {by:"claude", now, note:"цаг өнгөрсөн"});
  assert.deepEqual(d.platforms, ["tiktok"]); assert.deepEqual(d.times, {tiktok:"20:00"});
  assert.deepEqual(d.uploaded, {tiktok:"2026-12-10T20:00"});
  assert.equal(d.status, "scheduled");
  assert.match(d.history.at(-2), /dropped meta · цаг өнгөрсөн$/);
  const t = dropEvent(markUploaded(approved(), "meta", "2026-12-10T12:30", {by:"c",now}), "tiktok", {by:"c",now});
  assert.deepEqual(t.platforms, ["instagram","facebook"]); assert.equal(t.status, "scheduled");
  const open = dropEvent(approved(), "tiktok", {by:"c",now});
  assert.equal(open.status, "approved"); assert.deepEqual(open.uploaded, {meta:null});
});

test("dropEvent refusals", () => {
  assert.throws(() => dropEvent(dropEvent(approved(), "meta", {by:"c",now}), "tiktok", {by:"c",now}), /another event/);
  assert.throws(() => dropEvent(markUploaded(approved(), "meta", "x", {by:"c",now}), "meta", {by:"c",now}), /meta is already uploaded/);
  assert.throws(() => dropEvent(newCard({platforms:["instagram","tiktok"]},{id:"p1",by:"c",now}), "meta", {by:"c",now}), /drop-event needs an approved card/);
  assert.throws(() => dropEvent(approved(), "youtube", {by:"c",now}), /unknown event youtube/);
});

test("clearUploads fails a scheduled card and nulls every upload", () => {
  let s = markUploaded(markUploaded(approved(), "meta", "a", {by:"c",now}), "tiktok", "b", {by:"c",now});
  assert.equal(s.status, "scheduled");
  const f = clearUploads(s, {by:"claude", now, note:"дээр нийтлэгдээгүй"});
  assert.equal(f.status, "failed"); assert.deepEqual(f.uploaded, {meta:null, tiktok:null});
  assert.match(f.history.at(-1), /scheduled → failed · дээр нийтлэгдээгүй · uploads cleared$/);
  assert.equal(markUploaded(applyStatus(f, "approved", {by:"app",now}), "meta", "c", {by:"c",now}).status, "approved");
  assert.throws(() => clearUploads(approved(), {by:"c",now}), /--clear-uploads needs a scheduled card/);
});

test("moveCard refuses a past or impossible date", () => {
  const c = newCard({platforms:["tiktok"], date:"2026-12-20"},{id:"p1",by:"c",now});
  assert.equal(moveCard(c, "2026-12-08", {by:"c",now}).date, "2026-12-08");
  for (const d of ["2026-12-07", "2026-12-01"]) assert.throws(() => moveCard(c, d, {by:"c",now}), /move needs a future date/);
  for (const d of ["2027-02-31", "2027-13-01", "13/12"]) assert.throws(() => moveCard(c, d, {by:"c",now}), /bad date/);
});

test("markUploaded refuses an event that is already uploaded", () => {
  const now = new Date();
  let c = newCard({platforms:["instagram","tiktok"], media:"carousel"}, {id:"p1", by:"c", now});
  c = applyStatus(applyStatus(c, "draft", {by:"c", now}), "approved", {by:"c", now});
  c = markUploaded(c, "meta", "2026-12-10T12:30", {by:"c", now});
  assert.throws(() => markUploaded(c, "meta", "2026-12-11T12:30", {by:"c", now}), /meta is already uploaded/);
});
