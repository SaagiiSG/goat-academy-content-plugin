import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadBoard, setStatus, queueRequest, appendTaste, saveFootage, openClaudeCode, slidePaths } from "../app/src/data.mjs";

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "appdata-"));
  const real = p => p.replace(/^~\//, root + "/");
  const fake = { fs: {
    readFile: (p, enc) => fs.readFile(real(p), enc),
    writeFile: (p, d, enc) => fs.writeFile(real(p), d, enc),
    appendFile: (p, d, enc) => fs.appendFile(real(p), d, enc),
    readdir: async p => (await fs.readdir(real(p), { withFileTypes: true })).map(e => ({
      name: e.name, isFile: e.isFile(), isDirectory: e.isDirectory(), isSymbolicLink: e.isSymbolicLink() })),
    exists: p => fs.access(real(p)).then(() => true, () => false),
    mkdir: (p, o) => fs.mkdir(real(p), o).then(() => {}),
    rename: (a, b) => fs.rename(real(a), real(b)),
  } };
  const home = path.join(root, ".goat-academy");
  const card = (id, status = "draft") => ({ id, status, date: "2026-12-10", waiting_on: null, platforms: ["instagram"], uploaded: { meta: null }, history: ["2026-12-01 09:00 · goat · new → idea"] });
  const put = async (rel, obj) => { await fs.mkdir(path.dirname(path.join(home, rel)), { recursive: true }); await fs.writeFile(path.join(home, rel), typeof obj === "string" ? obj : JSON.stringify(obj)); };
  return { root, home, fake, card, put };
}

test("loadBoard reads cards, plan and pending requests", async () => {
  const { fake, card, put } = await fixture();
  for (const id of ["p0001", "p0002", "p0003"]) await put(`posts/${id}/card.json`, card(id));
  await put("plan/2020-01-01.json", { id: "2020-01-01", start: "2020-01-01", end: "2020-01-28" });
  await put("plan/2099-01-01.json", { id: "2099-01-01", start: "2099-01-01", end: "2099-01-28" });
  await put("state.json", { setup_done: true });
  await put("requests/a.json", { kind: "change", card: "p0001" });
  await put("requests/done/b.json", { kind: "answer", card: "p0002" });
  const b = await loadBoard(fake);
  assert.equal(b.cards.length, 3);
  assert.equal(b.missing, false);
  assert.equal(b.plan.id, "2099-01-01"); // none holds today, so the latest
  assert.equal(b.state.setup_done, true);
  assert.deepEqual(b.pendingRequests, [{ file: "a.json", card: "p0001", kind: "change" }]);
});

test("loadBoard returns progress", async () => {
  const { fake, card, put } = await fixture();
  await put("posts/p0001/card.json", card("p0001"));
  assert.equal((await loadBoard(fake)).progress, null);
  const progress = { card: "p0001", n: 2, total: 5, label: "x", paid: false, at: "2026-12-09T10:00:00Z" };
  await put("progress.json", progress);
  assert.deepEqual((await loadBoard(fake)).progress, progress);
});

test("missing folder gives an empty board", async () => {
  const { fake } = await fixture();
  const b = await loadBoard(fake);
  assert.equal(b.missing, true);
  assert.deepEqual(b.cards, []);
});

test("setStatus approves and records app", async () => {
  const { fake, card, put, home } = await fixture();
  await put("posts/p0001/card.json", card("p0001"));
  const next = await setStatus(fake, card("p0001"), "approved", {});
  assert.equal(next.status, "approved");
  const onDisk = JSON.parse(await fs.readFile(path.join(home, "posts/p0001/card.json"), "utf8"));
  assert.match(onDisk.history.at(-1), /· app · draft → approved$/);
  assert.deepEqual(await fs.readdir(path.join(home, "posts/p0001")), ["card.json"]);
});

test("setStatus refuses when the file changed underneath", async () => {
  const { fake, card, put } = await fixture();
  await put("posts/p0001/card.json", card("p0001", "approved"));
  await assert.rejects(setStatus(fake, card("p0001", "draft"), "idea", {}), /stale/);
});

test("setStatus refuses when Claude writes while the tmp file is written", async () => {
  const { fake, card, put, home } = await fixture();
  await put("posts/p0001/card.json", card("p0001"));
  const write = fake.fs.writeFile;
  fake.fs.writeFile = async (p, d, e) => { // a concurrent writer lands while we write the tmp file
    const c = card("p0001"); c.history.push("x · goat · note");
    await fs.writeFile(path.join(home, "posts/p0001/card.json"), JSON.stringify(c));
    return write(p, d, e);
  };
  await assert.rejects(setStatus(fake, card("p0001"), "approved", {}), /stale/);
});

test("queueRequest writes the request file", async () => {
  const { fake, home } = await fixture();
  const name = await queueRequest(fake, { kind: "change", card: "p0003", text: "богино болго" });
  assert.match(name, /^\d{8}-\d{6}-p0003-change(-\d+)?\.json$/);
  const r = JSON.parse(await fs.readFile(path.join(home, "requests", name), "utf8"));
  assert.equal(r.text, "богино болго");
  assert.equal(r.by, "app");
  assert.equal(r.card, "p0003");
  assert.ok(!isNaN(new Date(r.at)));
});

test("slidePaths lists a post's images in name order, and none without a slides folder", async () => {
  const { fake, put } = await fixture();
  for (const n of ["slide-02.png", "slide-01.JPG", "notes.txt", "slide-03.webp"]) await put(`posts/p0001/slides/${n}`, "x");
  assert.deepEqual(await slidePaths(fake, "p0001"), ["slide-01.JPG", "slide-02.png", "slide-03.webp"].map(n => `~/.goat-academy/posts/p0001/slides/${n}`));
  assert.deepEqual(await slidePaths(fake, "p0002"), []);
});

test("queueRequest never overwrites a same-second request", async () => {
  const { fake, home } = await fixture();
  const t = new Date(2026, 11, 8, 10, 0, 0);
  const a = await queueRequest(fake, { kind: "change", card: "p0003", text: "1" }, t);
  const b = await queueRequest(fake, { kind: "change", card: "p0003", text: "2" }, t);
  assert.notEqual(a, b);
  assert.match(b, /-p0003-change-2\.json$/);
  assert.equal(JSON.parse(await fs.readFile(path.join(home, "requests", a), "utf8")).text, "1");
  assert.equal(JSON.parse(await fs.readFile(path.join(home, "requests", b), "utf8")).text, "2");
});

test("appendTaste creates the heading once", async () => {
  const { fake, home } = await fixture();
  await appendTaste(fake, "p0001", "like", "богино");
  await appendTaste(fake, "p0002", "dislike", "урт");
  const t = await fs.readFile(path.join(home, "taste.md"), "utf8");
  assert.equal(t.match(/## Апп-аас/g).length, 1);
  const lines = t.split("\n").filter(l => l.startsWith("- "));
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^- \d{4}-\d{2}-\d{2} · p0001 · like · "богино"$/);
});

test("saveFootage writes files and refuses over 500 MB", async () => {
  const { fake, home } = await fixture();
  const small = { name: "a.mp4", size: 3, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
  assert.deepEqual(await saveFootage(fake, "p0001", [small]), ["~/.goat-academy/posts/p0001/raw/a.mp4"]);
  assert.equal((await fs.readFile(path.join(home, "posts/p0001/raw/a.mp4"))).length, 3);
  const big = { name: "b.mp4", size: 501 * 1024 * 1024, arrayBuffer: async () => { throw new Error("read"); } };
  await assert.rejects(saveFootage(fake, "p0001", [big]), /Finder/);
});

test("openClaudeCode opens claude://code/new with the prompt encoded, per platform, and throws on failure", async () => {
  const ran = [];
  const fake = (platform, code = 0) => ({ os: { platform: async () => platform }, childProcess: { exec: async (cmd) => (ran.push(cmd), { code, stderr: code ? "no handler" : "" }) } });
  await openClaudeCode(fake("darwin"), "/goat-make");
  await openClaudeCode(fake("win32"), "a \"b\" & c");
  assert.deepEqual(ran, ['open "claude://code/new?q=%2Fgoat-make"', 'start "" "claude://code/new?q=a%20%22b%22%20%26%20c"']);
  await assert.rejects(openClaudeCode(fake("darwin", 1), "x"), /open failed: no handler/);
});
