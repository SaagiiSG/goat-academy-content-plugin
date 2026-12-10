// Pure helpers for the Claude chat panel (binary lookup, shell env, stream-json parsing). Plain JS so node --test can import it.

export const APP_NOTE = [
  "You are running inside the GOAT студи app chat, not the Claude Code window.",
  "The app shows waiting questions (cards with `waiting_on`) and approvals itself. Never ask those in chat, and never move a card to approved unless autonomy is on in state.json (then follow goat-make).",
  "Ignore session-start notes that tell you to ask about waiting posts; the app shows those.",
  "Ask in chat only what the step in front of you needs right now (for example the filming yes or no), one short question at a time.",
  "Claude's built-in browser isn't available here. If a step needs it (logging in, research reads, audits, uploads when `upload_browser` is `builtin`) or is updating the GOAT студи app (goat-studio), stop that step and reply with exactly `NEEDS_CLAUDE_CODE: <skill>`.",
  "Keep replies short and in Mongolian.",
].join(" ");

// Interactive login shell, so the member's profile (API keys, Node, uv) is loaded; the marker skips profile noise.
export const ENV_CMD = '"${SHELL:-/bin/zsh}" -ilc \'printf "__GOAT_ENV__\\0"; env -0\'';

const MARKER = "__GOAT_ENV__\0";
const DROP = /^(ANTHROPIC_|CLAUDE_CODE_USE_)/; // usage must bill the member's plan: no API key, gateway or cloud provider (CLAUDE_CODE_OAUTH_TOKEN stays)
const extraPath = home => [`${home}/.local/bin`, "/opt/homebrew/bin", "/usr/local/bin"];

/** @returns {Record<string,string>|null} null when the marker is missing */
export function cleanEnv(raw, home) {
  const at = raw.indexOf(MARKER);
  if (at < 0) return null;
  /** @type {Record<string,string>} */
  const env = {};
  for (const part of raw.slice(at + MARKER.length).split("\0")) {
    const eq = part.indexOf("=");
    if (eq > 0) env[part.slice(0, eq)] = part.slice(eq + 1);
  }
  for (const k in env) if (DROP.test(k)) delete env[k];
  const have = (env.PATH || "").split(":");
  env.PATH = [...have, ...extraPath(home).filter(d => !have.includes(d))].filter(Boolean).join(":");
  return env;
}

export const FALLBACK_ENV = (home, user) => ({
  HOME: home,
  USER: user,
  PATH: ["/usr/bin", "/bin", "/usr/sbin", "/sbin", ...extraPath(home)].join(":"),
});

const cmpVersion = (a, b) => {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
};

/** @param {{exists:(p:string)=>Promise<boolean>, readdir:(p:string)=>Promise<{name:string,isDirectory:boolean}[]>}} fs */
export async function findClaudeBinary(fs, home, platform) {
  if (platform !== "darwin") return null;
  const root = `${home}/Library/Application Support/Claude/claude-code`;
  try {
    if (await fs.exists(root)) {
      const versions = (await fs.readdir(root)).filter(e => e.isDirectory).map(e => e.name).sort((a, b) => cmpVersion(b, a));
      for (const v of versions) {
        for (const h of (await fs.readdir(`${root}/${v}`)).filter(e => e.isDirectory)) {
          const p = `${root}/${v}/${h.name}/claude.app/Contents/MacOS/claude`;
          if (await fs.exists(p)) return p;
        }
      }
    }
  } catch { /* unreadable Application Support: try the other places */ }
  for (const p of [`${home}/.local/bin/claude`, "/opt/homebrew/bin/claude", "/usr/local/bin/claude"]) {
    if (await fs.exists(p)) return p;
  }
  return null;
}

/** @returns {(chunk:string)=>object[]} */
export function lineSplitter() {
  let buf = "";
  return chunk => {
    buf += chunk;
    const lines = buf.split("\n");
    buf = /** @type {string} */ (lines.pop());
    const out = [];
    for (const l of lines) {
      try { const v = JSON.parse(l); if (typeof v === "object" && v !== null) out.push(v); } catch { /* hook or profile noise */ }
    }
    return out;
  };
}

/** @typedef {{type:"init",sessionId:string,auto:boolean}|{type:"text",text:string}|{type:"activity",text:string}|{type:"result",error:boolean,text:string}} Update */

/** @returns {Update|null} */
export function toUpdate(ev) {
  if (ev.type === "system" && ev.subtype === "init") return { type: "init", sessionId: ev.session_id, auto: ev.permissionMode === "auto" };
  if (ev.type === "assistant") {
    const blocks = ev.message?.content || [];
    const text = blocks.filter(b => b.type === "text").map(b => b.text).join("");
    if (text) return { type: "text", text };
    const tool = blocks.find(b => b.type === "tool_use");
    if (tool) return { type: "activity", text: tool.input?.description || tool.name };
    return null;
  }
  if (ev.type === "result") return { type: "result", error: ev.is_error === true || ev.subtype !== "success", text: ev.result || "" };
  return null;
}

// The marker on a line of its own, maybe in backticks, bold or a quote.
const MARK = /^[ \t`*>]*NEEDS_CLAUDE_CODE:[ \t]*([^\s`*]+).*$/gm;
export const needsClaudeCode = text => [...text.matchAll(MARK)][0]?.[1] ?? null;
/** Claude's text without the marker line: the panel shows «Claude Code-д нээх» in its place. */
export const hideMarker = text => text.replace(MARK, "").trim();

export function spawnArgs(chat, today) {
  const args = ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--permission-mode", "auto", "--append-system-prompt", APP_NOTE];
  if (chat.session_id && chat.session_date === today) args.push("--resume", chat.session_id);
  return args;
}

/**
 * Where the composer's text goes (R18). An active waiting question takes it as an answer, unless the member left question
 * mode: «Алгасах», Засах or «Файл» (`skipped`), or any chat with Claude after `since` (ISO, when question mode began).
 */
export const routeSend = (activeQuestion, skipped, messages = [], since = "") =>
  activeQuestion && !skipped && !messages.some(m => m.role !== "app" && m.at > since) ? "answer" : "claude";
