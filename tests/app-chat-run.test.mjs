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
      stdin: { write: async d => { p.written.push(d); }, end: async () => {} },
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
  return { chat, files, procs, execs, advance: () => { t = new Date(t.getTime() + 86400000); }, saved: () => JSON.parse(files.get("~/.goat-academy/chat.json")) };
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

test("send during a slow check is refused, then works with the cleaned env", async () => {
  let open;
  const gate = new Promise(r => (open = r));
  const { chat, procs } = setup({ gate });
  const checking = chat.check();
  await tick(); await tick();
  assert.equal(await chat.send("early"), false);
  assert.equal(chat.state().messages.length, 0);
  assert.equal(procs.length, 0);
  open();
  await checking;
  assert.equal(chat.state().status, "idle");
  assert.equal(await chat.send("ok"), true);
  assert.equal(procs[0].opts.env.MARK, "1");
  assert.equal("ANTHROPIC_API_KEY" in procs[0].opts.env, false);
});

test("auth status with a non-zero exit code still parses", async () => {
  const { chat } = setup({ auth: '{"loggedIn":false}', status: 1 });
  await chat.check();
  assert.equal(chat.state().status, "signedOut");
});
