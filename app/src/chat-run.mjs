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
  let data = { messages: [] }; // chat.json: messages, session_id, session_date, greeted, turn_at, ended_at
  const dead = new WeakSet(); // platform ChildProcess objects may be frozen: never assign onto them
  let home = "", bin = null, env = null, proc = null, pending = null, said = false, started = false, saving = Promise.resolve(), checking = saving;
  const today = () => ymd(now());
  const state = () => ({ ...s, messages: [...s.messages], turnAt: data.turn_at ?? "", endedAt: data.ended_at ?? "" });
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
  const ended = () => { data.ended_at = now().toISOString(); save(); }; // a result, our stop or an exit: later progress is another Claude's
  const drop = () => { const p = proc; proc = null; p?.kill("SIGKILL"); };
  const killLater = p => sleep(KILL_AFTER).then(() => dead.has(p) || p.kill("SIGKILL"));

  // send() waits for this, so «Хийх» in the first seconds goes to the chat, not to a Claude Code window.
  const check = () => (checking = (async () => {
    set({ status: "checking", reason: "" });
    try { data = JSON.parse(await fs.readFile(CHAT, "utf8")); if (!Array.isArray(data.messages)) throw 0; } catch { data = { messages: [] }; }
    s.messages = data.messages; // before ended(): its save writes s.messages
    const open = data.turn_at > (data.ended_at ?? ""); // a turn was running when the app closed: it is over now
    if (open) ended();
    emit();
    home = await os.homedir();
    bin = null; // send() stays refused until check() is done
    const found = await findClaudeBinary(fs, home, await os.platform());
    if (!found) return set({ status: "unavailable", reason: (await os.platform()) === "darwin" ? "noBinary" : "notMac" });
    let loggedIn = true;
    try { loggedIn = JSON.parse((await cp.exec(`"${found}" auth status`)).stdout).loggedIn !== false; } catch { /* cannot tell: let the first message find out */ }
    let raw = null;
    try { raw = cleanEnv((await cp.exec(ENV_CMD, { timeout: 10000 })).stdout, home); } catch { /* fall back below */ }
    env = raw ?? FALLBACK_ENV(home, await os.username());
    bin = found;
    set({ envWarn: raw === null, status: loggedIn ? (open ? "stopped" : "idle") : "signedOut" });
  })());

  function onUpdate(u) {
    if (u.type === "init") {
      started = true;
      data.session_id = u.sessionId; data.session_date = today(); save();
      if (!u.auto) { drop(); ended(); set({ status: "unavailable", reason: "noAuto" }); }
    } else if (u.type === "text") {
      said = true;
      set({ needsCode: needsClaudeCode(u.text) ?? s.needsCode });
      add("claude", u.text);
    } else if (u.type === "activity") set({ activity: u.text });
    else if (u.type === "result") {
      if (u.error && !said && u.text) add("claude", u.text);
      said = false;
      ended();
      const out = u.error && /\/login|logged in|authenticat|unauthori[sz]ed|oauth|invalid api key|\b401\b/i.test(u.text); // an expired sign-in: «Claude-д нэвтрэх», then a fresh process
      if (out) drop();
      set({ status: out ? "signedOut" : "idle", activity: "" });
    }
  }

  function spawnProc() {
    let p;
    started = false;
    try { p = cp.spawn(bin, spawnArgs(data, today()), { cwd: `${home}/.goat-academy`, env }); } catch { return set({ status: "unavailable", reason: "spawnFail" }); }
    const split = lineSplitter();
    p.stdout.on("data", chunk => { if (p === proc) for (const ev of split(chunk)) { if (p !== proc) break; const u = toUpdate(ev); if (u) onUpdate(u); } });
    p.on("exit", () => {
      dead.add(p);
      if (p !== proc) return;
      proc = null; said = false;
      // Gone before init (a bad --resume id, a refused flag): resuming again would fail all day, so drop the session.
      if (!started) { delete data.session_id; ended(); return set({ status: "unavailable", reason: "spawnFail", activity: "" }); }
      if (s.status === "working") { ended(); set({ status: "stopped", activity: "" }); }
    });
    p.on("error", () => { dead.add(p); if (p !== proc) return; proc = null; ended(); set({ status: "unavailable", reason: "spawnFail" }); });
    proc = p;
  }

  async function send(text) {
    if (s.status === "checking") await checking.catch(() => {});
    if (!bin || s.status === "checking" || s.status === "unavailable" || s.status === "signedOut") return false;
    if (data.session_date && data.session_date !== today()) { // one session per day, also when the process lives past midnight
      greet();
      if (proc && s.status === "idle") { const p = proc; proc = null; p.stdin.end(); killLater(p); }
    }
    set({ needsCode: null });
    await add("me", text);
    pending ||= (async () => { if (!proc) spawnProc(); })().finally(() => { pending = null; });
    await pending;
    const p = proc;
    if (!p) return false;
    if (s.status !== "working") { data.turn_at = now().toISOString(); save(); } // this turn's start: older progress is a leftover
    set({ status: "working" });
    await p.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: text } }) + "\n");
    return true;
  }

  async function stop() {
    const p = proc;
    if (!p || s.status !== "working") return; // the turn ended while the member read «Зогсоох уу?»
    proc = null; said = false;
    ended();
    set({ status: "stopped", activity: "" });
    await p.kill("SIGINT");
    killLater(p);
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
