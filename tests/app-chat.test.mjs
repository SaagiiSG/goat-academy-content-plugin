import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_NOTE, ENV_CMD, FALLBACK_ENV, cleanEnv, findClaudeBinary, lineSplitter, needsClaudeCode, routeSend, spawnArgs, toUpdate } from "../app/src/chat.mjs";

const AS = "/h/Library/Application Support/Claude/claude-code";
const bin = (v, h) => `${AS}/${v}/${h}/claude.app/Contents/MacOS/claude`;
const ent = name => ({ name, isFile: false, isDirectory: true, isSymbolicLink: false });
// tree: path -> child names; files: a set of existing file paths
const fakeFs = (tree, files = []) => ({
  exists: async p => p in tree || files.includes(p),
  readdir: async p => (tree[p] || []).map(ent),
});

test("findClaudeBinary picks the newest version", async () => {
  const tree = { [AS]: ["2.1.99", "2.1.335"], [`${AS}/2.1.99`]: ["aa"], [`${AS}/2.1.335`]: ["bb"] };
  const fs = fakeFs(tree, [bin("2.1.99", "aa"), bin("2.1.335", "bb")]);
  assert.equal(await findClaudeBinary(fs, "/h", "darwin"), bin("2.1.335", "bb"));
  assert.equal(await findClaudeBinary(fakeFs({}, ["/opt/homebrew/bin/claude"]), "/h", "darwin"), "/opt/homebrew/bin/claude");
  assert.equal(await findClaudeBinary(fakeFs({}, ["/h/.local/bin/claude", "/opt/homebrew/bin/claude"]), "/h", "darwin"), "/h/.local/bin/claude");
  assert.equal(await findClaudeBinary(fakeFs({}), "/h", "darwin"), null);
  assert.equal(await findClaudeBinary(fs, "/h", "win32"), null);
});

test("cleanEnv ignores profile noise and keeps multi-line values", () => {
  const raw = "Welcome!\n__GOAT_ENV__\0PATH=/usr/bin\0KIE_API_KEY=k\0ANTHROPIC_API_KEY=x\0ANTHROPIC_AUTH_TOKEN=y\0NOTE=a\nb\0";
  const env = cleanEnv(raw, "/h");
  assert.equal(env.KIE_API_KEY, "k");
  assert.equal(env.NOTE, "a\nb");
  assert.equal("ANTHROPIC_API_KEY" in env, false);
  assert.equal("ANTHROPIC_AUTH_TOKEN" in env, false);
  assert.equal(env.PATH, "/usr/bin:/h/.local/bin:/opt/homebrew/bin:/usr/local/bin");
  assert.equal(cleanEnv("no marker", "/h"), null);
});

test("ENV_CMD and FALLBACK_ENV keep their literal text", () => {
  assert.equal(ENV_CMD, '"${SHELL:-/bin/zsh}" -ilc \'printf "__GOAT_ENV__\\0"; env -0\'');
  assert.equal(FALLBACK_ENV("/h", "u").PATH, "/usr/bin:/bin:/usr/sbin:/sbin:/h/.local/bin:/opt/homebrew/bin:/usr/local/bin");
});

test("lineSplitter joins split lines and skips non-JSON", () => {
  const f = lineSplitter();
  assert.deepEqual(f('{"a":'), []);
  assert.deepEqual(f('1}\nhook says hi\n{"b"'), [{ a: 1 }]);
  assert.deepEqual(f(":2}\n"), [{ b: 2 }]);
});

test("toUpdate maps init, text, tool, result", () => {
  const init = m => ({ type: "system", subtype: "init", session_id: "S", permissionMode: m });
  assert.deepEqual(toUpdate(init("auto")), { type: "init", sessionId: "S", auto: true });
  assert.equal(toUpdate(init("default")).auto, false);
  const asst = content => ({ type: "assistant", message: { content } });
  assert.deepEqual(toUpdate(asst([{ type: "text", text: "a" }, { type: "text", text: "b" }])), { type: "text", text: "ab" });
  assert.deepEqual(toUpdate(asst([{ type: "tool_use", name: "Bash", input: { description: "Waiting" } }])), { type: "activity", text: "Waiting" });
  assert.deepEqual(toUpdate(asst([{ type: "tool_use", name: "Read", input: {} }])), { type: "activity", text: "Read" });
  assert.deepEqual(toUpdate({ type: "result", subtype: "success", is_error: true, result: "x" }), { type: "result", error: true, text: "x" });
  assert.equal(toUpdate({ type: "result", subtype: "success", is_error: false, result: "ok" }).error, false);
  assert.equal(toUpdate({ type: "result", subtype: "error_max_turns", result: "" }).error, true);
  assert.equal(toUpdate({ type: "rate_limit_event" }), null);
  assert.equal(toUpdate({ type: "system", subtype: "hook_started" }), null);
});

test("needsClaudeCode", () => {
  assert.equal(needsClaudeCode("x\nNEEDS_CLAUDE_CODE: goat-schedule"), "goat-schedule");
  assert.equal(needsClaudeCode("hi"), null);
});

test("spawnArgs resumes only today", () => {
  const withS = spawnArgs({ session_id: "S", session_date: "2026-12-09" }, "2026-12-09");
  assert.equal(withS[withS.indexOf("--resume") + 1], "S");
  for (const a of [withS, spawnArgs({ session_id: "S", session_date: "2026-12-08" }, "2026-12-09"), spawnArgs({}, "2026-12-09")]) {
    assert.equal(a[a.indexOf("--permission-mode") + 1], "auto");
    assert.equal(a[a.indexOf("--append-system-prompt") + 1], APP_NOTE);
  }
  assert.equal(spawnArgs({ session_id: "S", session_date: "2026-12-08" }, "2026-12-09").includes("--resume"), false);
  assert.equal(spawnArgs({}, "2026-12-09").includes("--resume"), false);
});

test("lineSplitter skips lines that are not objects", () => {
  assert.deepEqual(lineSplitter()('5\nnull\n"s"\n{"a":1}\n'), [{ a: 1 }]);
});

test("findClaudeBinary falls through when Application Support throws", async () => {
  const fs = { exists: async p => p === "/opt/homebrew/bin/claude" || p === AS, readdir: async () => { throw new Error("EACCES"); } };
  assert.equal(await findClaudeBinary(fs, "/h", "darwin"), "/opt/homebrew/bin/claude");
});

test("routeSend: active question answers, skip goes to Claude", () => {
  assert.equal(routeSend({ id: "p0005" }, false), "answer");
  assert.equal(routeSend({ id: "p0005" }, true), "claude");
  assert.equal(routeSend(null, false), "claude");
  assert.equal(routeSend(null, true), "claude");
});
