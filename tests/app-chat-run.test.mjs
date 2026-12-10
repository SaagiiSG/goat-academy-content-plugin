import { test } from "node:test";
import assert from "node:assert/strict";
import { createChat } from "../app/src/chat-run.mjs";
import { ENV_CMD } from "../app/src/chat.mjs";

const BIN = "/opt/homebrew/bin/claude";
const tick = () => new Promise(r => setImmediate(r));
const init = (mode = "auto") => ({ type: "system", subtype: "init", session_id: "S1", permissionMode: mode });
const say = text => ({ type: "assistant", message: { content: [{ type: "text", text }] } });
const done = { type: "result", subtype: "success", is_error: false, result: "ok" };

function setup({ chatJson, auth = '{"loggedIn":true}', platform = "darwin", gate = null, status = null, date = new Date(2026, 11, 9, 10) } = {}) {
  const files = new Map(chatJson === undefined ? [] : [["~/.goat-academy/chat.json", chatJson]]);
  const fs = {
    exists: async p => files.has(p) || p === BIN,
    readdir: async () => [],
    readFile: async p => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
    writeFile: async (p, d) => { files.set(p, d); },
    rename: async (a, b) => { files.set(b, files.get(a)); files.delete(a); },
    mkdir: async () => {},
  };
  const procs = [];
  const spawn = (cmd, args, opts) => {
    const h = {};
    const on = ev => (name, fn) => ((h[ev + name] ||= []).push(fn));
    const p = { cmd, args, opts, written: [], kills: [], h,
      stdout: { on: on("out") }, stderr: { on: on("err") },
      stdin: { write: async d => { p.written.push(d); }, end: async () => { p.ended = true; } },
      on: on(""), kill: async s => { p.kills.push(s); },
      out: ev => (h.outdata || []).forEach(f => f(JSON.stringify(ev) + "\n")),
      fire: (name, ...a) => (h[name] || []).forEach(f => f(...a)) };
    procs.push(p);
    return p;
  };
  const execs = [];
  const exec = async cmd => {
    execs.push(cmd);
    if (cmd === ENV_CMD) { await gate; return { stdout: "__GOAT_ENV__\0MARK=1\0ANTHROPIC_API_KEY=k\0PATH=/usr/bin\0", stderr: "", code: 0 }; }
    if (cmd.endsWith("auth status")) return { stdout: auth, stderr: "", code: status ?? 0 };
    return { stdout: "", stderr: "", code: 0 };
  };
  const desktop = { fs, childProcess: { exec, spawn }, os: { platform: async () => platform, homedir: async () => "/h", username: async () => "u" } };
  let t = date;
  const chat = createChat(desktop, () => {}, () => t, async () => {});
  return { chat, files, procs, execs, advance: (ms = 86400000) => { t = new Date(t.getTime() + ms); }, saved: () => JSON.parse(files.get("~/.goat-academy/chat.json")) };
}

test("two sends before init spawn once", async () => {
  const { chat, procs } = setup();
  await chat.check();
  const a = chat.send("a"), b = chat.send("b");
  await Promise.all([a, b]);
  assert.equal(procs.length, 1);
  assert.deepEqual(procs[0].written.map(l => JSON.parse(l).message.content), ["a", "b"]);
  assert.equal(procs[0].opts.cwd, "/h/.goat-academy");
  assert.equal(procs[0].opts.env.MARK, "1");
  assert.equal(chat.state().status, "working");
});

test("init saves the session, text and result update state", async () => {
  const { chat, procs, saved } = setup();
  await chat.check();
  await chat.send("hi");
  procs[0].out(init());
  procs[0].out(say("Сайн"));
  procs[0].out(done);
  await tick();
  assert.equal(saved().session_id, "S1");
  assert.equal(saved().session_date, "2026-12-09");
  assert.equal(chat.state().messages.at(-1).role, "claude");
  assert.equal(chat.state().status, "idle");
});

test("exit without result goes to stopped, next send resumes", async () => {
  const { chat, procs } = setup();
  await chat.check();
  await chat.send("hi");
  procs[0].out(init());
  await tick();
  procs[0].fire("exit", 1, null);
  assert.equal(chat.state().status, "stopped");
  await chat.send("x");
  assert.equal(procs.length, 2);
  assert.equal(procs[1].args[procs[1].args.indexOf("--resume") + 1], "S1");
});

test("noAuto stops the process", async () => {
  const { chat, procs } = setup();
  await chat.check();
  await chat.send("hi");
  procs[0].out(init("default"));
  assert.ok(procs[0].kills.length > 0);
  assert.equal(chat.state().status, "unavailable");
  assert.equal(chat.state().reason, "noAuto");
});

test("corrupt chat.json starts fresh", async () => {
  const { chat } = setup({ chatJson: "{oops" });
  await chat.check();
  assert.deepEqual(chat.state().messages, []);
  assert.equal(chat.state().status, "idle");
});

test("signed out", async () => {
  const { chat } = setup({ auth: '{"loggedIn":false}' });
  await chat.check();
  assert.equal(chat.state().status, "signedOut");
});

test("greet once a day", async () => {
  const { chat, advance } = setup();
  await chat.check();
  const nexts = () => chat.state().messages.filter(m => m.kind === "next").length;
  chat.greet(); chat.greet();
  assert.equal(nexts(), 1);
  advance();
  chat.greet();
  assert.equal(nexts(), 2);
});

test("100-message cap", async () => {
  const { chat, saved } = setup();
  await chat.check();
  for (let i = 0; i < 105; i++) await chat.send(`m${i}`);
  await tick();
  assert.equal(saved().messages.length, 100);
  assert.equal(saved().messages.at(-1).text, "m104");
});

test("stop sends SIGINT then SIGKILL if still alive", async () => {
  const { chat, procs } = setup();
  await chat.check();
  await chat.send("hi");
  await chat.stop();
  await tick();
  assert.deepEqual(procs[0].kills, ["SIGINT", "SIGKILL"]);
  assert.equal(chat.state().status, "stopped");
});

test("no binary and spawn error", async () => {
  const none = setup({ platform: "linux" });
  await none.chat.check();
  assert.equal(none.chat.state().reason, "notMac");
  const { chat, procs } = setup();
  await chat.check();
  await chat.send("hi");
  procs[0].fire("error", new Error("EPERM"));
  assert.equal(chat.state().reason, "spawnFail");
});

test("noAuto: later lines in the same chunk are ignored", async () => {
  const { chat, procs } = setup();
  await chat.check();
  await chat.send("hi");
  procs[0].h.outdata.forEach(f => f([init("default"), say("late"), done].map(e => JSON.stringify(e)).join("\n") + "\n"));
  assert.equal(chat.state().status, "unavailable");
  assert.equal(chat.state().reason, "noAuto");
  assert.equal(chat.state().messages.some(m => m.role === "claude"), false);
});

test("send during a slow check waits for it, then goes with the cleaned env", async () => {
  let open;
  const gate = new Promise(r => (open = r));
  const { chat, procs } = setup({ gate });
  const checking = chat.check();
  await tick(); await tick();
  const early = chat.send("early"); // «Хийх» in the first seconds: no Claude Code window
  await tick(); await tick();
  assert.equal(chat.state().messages.length, 0);
  assert.equal(procs.length, 0);
  open();
  await checking;
  assert.equal(await early, true);
  assert.equal(procs.length, 1);
  assert.equal(JSON.parse(procs[0].written[0]).message.content, "early");
  assert.equal(procs[0].opts.env.MARK, "1");
  assert.equal("ANTHROPIC_API_KEY" in procs[0].opts.env, false);
});

test("send during a check that ends signed out is refused", async () => {
  let open;
  const gate = new Promise(r => (open = r));
  const { chat, procs } = setup({ gate, auth: '{"loggedIn":false}' });
  const checking = chat.check();
  const early = chat.send("early");
  open();
  await checking;
  assert.equal(await early, false);
  assert.equal(procs.length, 0);
});

test("turn_at and ended_at: a send opens a turn, a result, our stop or an exit closes it", async () => {
  const { chat, procs, saved, advance } = setup();
  await chat.check();
  await chat.send("hi");
  await tick();
  const t0 = new Date(2026, 11, 9, 10).toISOString();
  assert.equal(saved().turn_at, t0);
  assert.equal(chat.state().turnAt, t0);
  advance(60000);
  await chat.send("mid-turn"); // a message typed mid-turn doesn't move the turn's start
  await tick();
  assert.equal(saved().turn_at, t0);
  procs[0].out(init()); procs[0].out(done);
  await tick();
  const t1 = new Date(2026, 11, 9, 10, 1).toISOString();
  assert.equal(saved().ended_at, t1);
  assert.equal(chat.state().endedAt, t1);
  advance(60000);
  await chat.send("again");
  advance(60000);
  await chat.stop();
  await tick();
  assert.equal(saved().ended_at, new Date(2026, 11, 9, 10, 3).toISOString());
  advance(60000);
  await chat.send("x");
  procs[1].out(init());
  advance(60000);
  procs[1].fire("exit", 1, null);
  await tick();
  assert.equal(saved().ended_at, new Date(2026, 11, 9, 10, 5).toISOString());
});

test("a turn still open when the app closed reads as stopped on the next load", async () => {
  const msg = { role: "me", text: "/goat-make p0003", at: "2026-12-09T15:00:00.000Z" };
  const open = JSON.stringify({ messages: [msg], session_id: "S1", session_date: "2026-12-09", turn_at: "2026-12-09T15:00:00.000Z", ended_at: "2026-12-09T14:00:00.000Z" });
  const { chat, saved } = setup({ chatJson: open });
  await chat.check();
  await tick();
  assert.equal(chat.state().status, "stopped");
  assert.ok(saved().ended_at > saved().turn_at); // closed now, so its leftover progress isn't "another Claude"
  assert.deepEqual(saved().messages, [msg]); // the history survives
  const closed = setup({ chatJson: JSON.stringify({ messages: [], turn_at: "2026-12-09T15:00:00.000Z", ended_at: "2026-12-09T15:01:00.000Z" }) });
  await closed.chat.check();
  assert.equal(closed.chat.state().status, "idle");
});

test("an auth error result shows the sign-in check and ends the process", async () => {
  const { chat, procs } = setup();
  await chat.check();
  await chat.send("hi");
  procs[0].out(init());
  procs[0].out({ type: "result", subtype: "success", is_error: true, result: "Invalid API key · Please run /login" });
  await tick();
  assert.equal(chat.state().status, "signedOut");
  assert.equal(chat.state().messages.at(-1).text, "Invalid API key · Please run /login");
  assert.ok(procs[0].kills.length > 0); // the next send after signing in starts fresh credentials
  const other = setup();
  await other.chat.check();
  await other.chat.send("hi");
  other.procs[0].out(init());
  other.procs[0].out({ type: "result", subtype: "error_during_execution", is_error: true, result: "Overloaded" });
  await tick();
  assert.equal(other.chat.state().status, "idle");
});

test("a token-count error is not a sign-out; an expired OAuth token is", async () => {
  for (const [text, want] of [
    ["Prompt is too long: 210000 tokens > 200000 maximum", "idle"],
    ["OAuth token has expired. Please obtain a new token or refresh your existing token.", "signedOut"],
    ["Not logged in · Please run /login", "signedOut"],
    ['Failed to authenticate. API Error: 401 {"type":"error","error":{"type":"authentication_error"}}', "signedOut"],
    ["Claude usage limit reached. Your limit will reset at 5pm", "idle"],
    ["API Error: 529 Overloaded", "idle"],
  ]) {
    const { chat, procs } = setup();
    await chat.check();
    await chat.send("hi");
    procs[0].out(init());
    procs[0].out({ type: "result", subtype: "success", is_error: true, result: text });
    await tick();
    assert.equal(chat.state().status, want, text);
  }
});

test("exit before init drops the session and shows the Claude Code button", async () => {
  const { chat, procs, saved } = setup({ chatJson: JSON.stringify({ messages: [], session_id: "BAD", session_date: "2026-12-09" }) });
  await chat.check();
  await chat.send("hi");
  assert.equal(procs[0].args[procs[0].args.indexOf("--resume") + 1], "BAD");
  procs[0].fire("exit", 1, null);
  await tick();
  assert.equal(chat.state().status, "unavailable");
  assert.equal(chat.state().reason, "spawnFail");
  assert.equal("session_id" in saved(), false);
  await chat.check(); // the next load spawns without the bad id
  await chat.send("x");
  assert.equal(procs[1].args.includes("--resume"), false);
});

test("a new day ends the long-lived process and starts a fresh session, with the day's greeting", async () => {
  const { chat, procs, advance } = setup();
  await chat.check();
  chat.greet();
  await chat.send("hi");
  procs[0].out(init()); procs[0].out(done);
  await tick();
  await chat.send("same day");
  assert.equal(procs.length, 1); // same day: the same process
  procs[0].out(done);
  await tick();
  advance();
  await chat.send("new day");
  await tick();
  assert.equal(procs.length, 2);
  assert.equal(procs[1].args.includes("--resume"), false);
  assert.equal(procs[0].ended, true); // stdin closed first
  assert.deepEqual(procs[0].kills, ["SIGKILL"]); // still alive after the wait
  assert.equal(JSON.parse(procs[1].written[0]).message.content, "new day");
  assert.deepEqual(chat.state().messages.slice(-2).map(m => m.kind ?? m.text), ["next", "new day"]); // the new day's greeting, then the message
});

test("stop after the turn already ended does nothing", async () => {
  const { chat, procs } = setup();
  await chat.check();
  await chat.send("hi");
  procs[0].out(init()); procs[0].out(done);
  await tick();
  await chat.stop(); // the tray's «Зогсоох» confirmed after the result came in
  await tick();
  assert.deepEqual(procs[0].kills, []);
  assert.equal(chat.state().status, "idle");
});

test("auth status with a non-zero exit code still parses", async () => {
  const { chat } = setup({ auth: '{"loggedIn":false}', status: 1 });
  await chat.check();
  assert.equal(chat.state().status, "signedOut");
});
