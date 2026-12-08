import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync, symlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { decide, SETUP_STEPS } from "../hooks/session_start.mjs";

const now = new Date(2026, 11, 7, 9);
const version = JSON.parse(readFileSync(new URL("../.claude-plugin/plugin.json", import.meta.url))).version;
const allSteps = Object.fromEntries(SETUP_STEPS.map(s => [s, "2026-12-01"]));
async function home(state, {profile = true, files = {}} = {}) {
  const h = await mkdtemp(join(tmpdir(), "goat-hook-"));
  if (profile) await writeFile(join(h, "profile.md"), "# Business\n");
  if (state !== undefined) await writeFile(join(h, "state.json"), typeof state === "string" ? state : JSON.stringify(state));
  for (const [p, c] of Object.entries(files)) { await mkdir(join(h, p, ".."), {recursive: true}); await writeFile(join(h, p), c); }
  return h;
}
const card = (id, o) => JSON.stringify({id, status: "idea", date: "2026-12-30", history: [], ...o});
const cardFiles = cs => Object.fromEntries(cs.map(([id, o]) => [`posts/${id}/card.json`, card(id, o)]));
const done = {setup_done: true, setup_steps: allSteps, mode: "learning"};
const planFile = end => ({"plan/2026-11-15.json": JSON.stringify({id: "2026-11-15", start: "2026-11-15", end})});

test("first session greets and counts", async () => {
  const h = await home(undefined, {profile: false});
  const m = await decide(h, now);
  assert.match(m, /\/goat-setup/); assert.match(m, /FIRST/);
  assert.equal(JSON.parse(await readFile(join(h, "state.json"), "utf8")).guided_sessions, 1);
  await decide(h, now); await decide(h, now);
  assert.equal(await decide(h, now), null);
});
test("resume names the next unfinished step", async () => {
  const h = await home({setup_steps: {business: "x", logins: "x"}});
  assert.match(await decide(h, now), /continue[\s\S]*tools|tools[\s\S]*continue/);
});
test("mid-setup does not mention goat-plan", async () => {
  const h = await home({setup_steps: {business: "x", logins: "x"}});
  assert.doesNotMatch(await decide(h, now), /goat-plan/);
});
test("v0.5 member (setup_done, no steps) gets resume", async () => {
  assert.match(await decide(await home({setup_done: true}), now), /continue/);
});
test("app requests come first", async () => {
  const h = await home(done, {files: {...planFile("2027-02-01"), "requests/a.json": "{}", "requests/done/x.json": "{}"}});
  const m = await decide(h, now);
  assert.match(m, /1 request/); assert.match(m, /goat-make/);
});
test("waiting cards are listed", async () => {
  const h = await home(done, {files: {...planFile("2027-02-01"), ...cardFiles([["p0001", {status: "waiting", waiting_on: "Which price?"}], ["p0002", {status: "waiting", waiting_on: "Which face?"}]])}});
  const m = await decide(h, now);
  assert.match(m, /2 posts/); assert.match(m, /Which price\?/); assert.match(m, /Which face\?/);
});
test("plan due when the plan ends within 7 days", async () => {
  assert.match(await decide(await home(done, {files: planFile("2026-12-12")}), now), /goat-plan/);
  assert.equal(await decide(await home(done, {files: planFile("2027-01-30")}), now), null);
});
test("due idea cards offer goat-week", async () => {
  const h = await home(done, {files: {...planFile("2027-02-01"), ...cardFiles([["p0001", {date: "2026-12-09"}]])}});
  assert.match(await decide(h, now), /goat-week/);
});
test("autonomy asked after 8 approvals, pointing at goat-make", async () => {
  const st = ["approved", "approved", "approved", "scheduled", "scheduled", "posted", "posted", "approved"];
  const h = await home(done, {files: {...planFile("2027-02-01"), ...cardFiles(st.map((s, i) => ["p000" + (i + 1), {status: s}]))}});
  const m = await decide(h, now);
  assert.match(m, /on its own|autonomy/); assert.match(m, /goat-make/); assert.doesNotMatch(m, /goat-week step 4/);
});
test("approved cards with an open upload offer goat-schedule, only after setup", async () => {
  const files = {...planFile("2027-02-01"), ...cardFiles([
    ["p0001", {status: "approved", date: "2026-12-09", uploaded: {meta: null, tiktok: "2026-12-08T20:00"}}],
    ["p0002", {status: "approved", date: "2026-12-09", uploaded: {meta: null}}],
    ["p0003", {status: "approved", uploaded: {meta: "2026-12-09T12:30"}}],
    ["p0004", {status: "scheduled", uploaded: {meta: null}}]])};
  assert.match(await decide(await home(done, {files}), now), /2 approved posts wait for upload[\s\S]*\/goat-schedule/);
  assert.doesNotMatch(await decide(await home({setup_steps: {business: "x"}}, {files}), now), /goat-schedule/);
});
test("a stop inside step 1 resumes and does not use up a guided session", async () => {
  const h = await home(undefined, {profile: false, files: {"sources/chat-memory.md": "x"}});
  const m = await decide(h, now);
  assert.match(m, /continue \/goat-setup/); assert.match(m, /If the member declines, don't push/); assert.doesNotMatch(m, /not started|FIRST/);
  const st = JSON.parse(await readFile(join(h, "state.json"), "utf8").catch(() => "{}"));
  assert.equal(st.guided_sessions, undefined);
});
test("an empty sources folder or a lone setup_steps.app is not a resume: rule 1, counted", async () => {
  for (const [state, mk] of [[undefined, true], [{setup_steps: {app: "skipped"}}, false]]) {
    const h = await home(state, {profile: false});
    if (mk) { await mkdir(join(h, "sources")); await writeFile(join(h, "sources", ".DS_Store"), "x"); await writeFile(join(h, "sources", "Thumbs.db"), "x"); }
    assert.match(await decide(h, now), /FIRST/);
    assert.equal(JSON.parse(await readFile(join(h, "state.json"), "utf8")).guided_sessions, 1);
  }
});
test("the upload nudge needs an event that can upload now", async () => {
  const f = planFile("2027-02-01");
  const near = (d, extra = {}) => ({...f, ...cardFiles([["p0001", {status: "approved", date: d, uploaded: {meta: null}}]])});
  assert.match(await decide(await home(done, {files: near("2026-12-17")}), now), /\/goat-schedule/); // today + 10, inclusive
  assert.doesNotMatch(await decide(await home(done, {files: near("2026-12-27")}) , now) ?? "", /goat-schedule/);
  assert.match(await decide(await home(done, {files: near("2026-12-06")}), now), /\/goat-schedule/); // overdue: goat-schedule moves it
  const log = {"2026-12-07": [{card: "x", event: "tiktok"}, {card: "y", event: "meta"}]};
  assert.doesNotMatch(await decide(await home({...done, upload_log: log}, {files: near("2026-12-08")}), now) ?? "", /goat-schedule/);
});
test("app update offered after a plugin update", async () => {
  const f = planFile("2027-02-01");
  assert.match(await decide(await home({...done, app_url: "x", app_version: "0.9.0"}, {files: f}), now), /goat-studio/);
  assert.equal(await decide(await home({...done, app_url: "x", app_version: version}, {files: f}), now), null);
});
test("unread autopilot report", async () => {
  const h = await home(done, {files: {...planFile("2027-02-01"), "autopilot/last-run.md": "ran"}});
  assert.match(await decide(h, now), /autopilot/);
});
test("bad state never throws", async () => {
  for (const p of [true, false]) {
    const h = await home("{", {profile: p});
    await decide(h, now);
    assert.equal(await readFile(join(h, "state.json"), "utf8"), "{");
  }
});
test("runs through a symlinked hooks dir", async t => {
  const tmp = await mkdtemp(join(tmpdir(), "goat-link-"));
  try { symlinkSync(fileURLToPath(new URL("../hooks", import.meta.url)), join(tmp, "hooks")); }
  catch { return t.skip("cannot symlink"); }
  const r = spawnSync(process.execPath, [join(tmp, "hooks", "session_start.mjs")], {env: {...process.env, GOAT_HOME: await mkdtemp(join(tmpdir(), "goat-hook-"))}, encoding: "utf8"});
  assert.equal(JSON.parse(r.stdout).hookSpecificOutput.hookEventName, "SessionStart");
});
