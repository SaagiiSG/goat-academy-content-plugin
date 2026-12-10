// Chat runtime: one long-lived `claude -p` stream-json process over the desktop API.
import { HOME } from "./data.mjs";
import { ymd } from "./weeks.mjs";
import { ENV_CMD, FALLBACK_ENV, cleanEnv, findClaudeBinary, lineSplitter, needsClaudeCode, spawnArgs, toUpdate } from "./chat.mjs";

const KEEP = 100;
const KILL_AFTER = 3000;
const CHAT = `${HOME}/chat.json`;

/** @param {any} desktop @param {(s:any)=>void} onChange @param {()=>Date} now @param {(ms:number)=>Promise<void>} sleep */
export function createChat(desktop, onChange, now = () => new Date(), sleep = ms => new Promise(r => setTimeout(r, ms))) {
  const { fs, childProcess: cp, os } = desktop;
  const s = { status: "checking", reason: "", envWarn: false, messages: [], activity: "", needsCode: null };
  let data = { messages: [] }; // chat.json: messages, session_id, session_date, greeted
  let home = "", bin = null, env = null, proc = null, pending = null, said = false, saving = Promise.resolve();
  const today = () => ymd(now());
  const state = () => ({ ...s, messages: [...s.messages] });
  const emit = () => onChange(state());
  const set = patch => { Object.assign(s, patch); emit(); };

  const save = () => {
    s.messages = s.messages.slice(-KEEP);
    data.messages = s.messages;
    const text = JSON.stringify(data);
    return (saving = saving.then(async () => {
      try { await fs.mkdir(HOME, { recursive: true }); await fs.writeFile(`${CHAT}.tmp`, text, "utf8"); await fs.rename(`${CHAT}.tmp`, CHAT); } catch { /* chat history is a convenience; keep chatting */ }
    }));
  };
  const add = (role, text, extra = {}) => { s.messages.push({ role, text, at: now().toISOString(), ...extra }); emit(); return save(); };

  async function check() {
    set({ status: "checking", reason: "" });
    try { data = JSON.parse(await fs.readFile(CHAT, "utf8")); if (!Array.isArray(data.messages)) throw 0; } catch { data = { messages: [] }; }
    s.messages = data.messages;
    home = await os.homedir();
    bin = await findClaudeBinary(fs, home, await os.platform());
    if (!bin) return set({ status: "unavailable", reason: (await os.platform()) === "darwin" ? "noBinary" : "notMac" });
    let loggedIn = true;
    try { loggedIn = JSON.parse((await cp.exec(`"${bin}" auth status`)).stdout).loggedIn !== false; } catch { /* cannot tell: let the first message find out */ }
    let raw = null;
    try { raw = cleanEnv((await cp.exec(ENV_CMD, { timeout: 10000 })).stdout, home); } catch { /* fall back below */ }
    env = raw ?? FALLBACK_ENV(home, await os.username());
    set({ envWarn: raw === null, status: loggedIn ? "idle" : "signedOut" });
  }

  function onUpdate(u) {
    if (u.type === "init") {
      data.session_id = u.sessionId; data.session_date = today(); save();
      if (!u.auto) { const p = proc; proc = null; p?.kill("SIGKILL"); set({ status: "unavailable", reason: "noAuto" }); }
    } else if (u.type === "text") {
      said = true;
      set({ needsCode: needsClaudeCode(u.text) ?? s.needsCode });
      add("claude", u.text);
    } else if (u.type === "activity") set({ activity: u.text });
    else if (u.type === "result") {
      if (u.error && !said && u.text) add("claude", u.text);
      said = false;
      set({ status: "idle", activity: "" });
    }
  }

  function spawnProc() {
    let p;
    try { p = cp.spawn(bin, spawnArgs(data, today()), { cwd: `${home}/.goat-academy`, env }); } catch { return set({ status: "unavailable", reason: "spawnFail" }); }
    p.dead = false;
    const split = lineSplitter();
    p.stdout.on("data", chunk => { if (p === proc) for (const ev of split(chunk)) { const u = toUpdate(ev); if (u) onUpdate(u); } });
    p.on("exit", () => { p.dead = true; if (p !== proc) return; proc = null; said = false; if (s.status === "working") set({ status: "stopped", activity: "" }); });
    p.on("error", () => { p.dead = true; if (p !== proc) return; proc = null; set({ status: "unavailable", reason: "spawnFail" }); });
    proc = p;
  }

  async function send(text) {
    if (!bin || s.status === "unavailable" || s.status === "signedOut") return;
    set({ needsCode: null });
    await add("me", text);
    pending ||= (async () => { if (!proc) spawnProc(); })().finally(() => { pending = null; });
    await pending;
    const p = proc;
    if (!p) return;
    set({ status: "working" });
    await p.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: text } }) + "\n");
  }

  async function stop() {
    const p = proc;
    if (!p) return;
    proc = null; said = false;
    set({ status: "stopped", activity: "" });
    await p.kill("SIGINT");
    sleep(KILL_AFTER).then(() => { if (!p.dead) return p.kill("SIGKILL"); });
  }

  async function signIn() {
    await cp.exec(`"${bin}" auth login`, { timeout: 300000 });
    await check();
  }

  function greet() {
    if (data.greeted === today()) return;
    data.greeted = today();
    add("app", "", { kind: "next" });
  }

  return { state, check, send, stop, signIn, greet };
}
