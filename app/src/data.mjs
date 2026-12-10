// Data layer over the Claude desktop file API. Plain JS so node --test can import it.
import { applyStatus } from "../../scripts/lib/card-core.mjs";
import { parseResults } from "./weeks.mjs";

export const HOME = "~/.goat-academy";
const MAX_FOOTAGE = 500 * 1024 * 1024;
const p2 = n => String(n).padStart(2, "0");
const day = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; // local date, same as pace.mjs localToday

/** @typedef {{id:string,status:string,history:string[],[k:string]:any}} Card */
/** @typedef {{cards:Card[],plan:any,state:any,pendingRequests:{file:string,card:string,kind:string}[],results:any[],progress:{card:string,n:number,total:number,label:string,paid:boolean,at:string}|null,missing:boolean,loadedAt:string}} Board */

const readJson = async (fs, p) => JSON.parse(await fs.readFile(p, "utf8"));
const list = async (fs, p) => ((await fs.exists(p)) ? fs.readdir(p) : []);

/** @returns {Promise<Board>} */
export async function loadBoard(desktop) {
  const fs = desktop.fs;
  const loadedAt = new Date().toISOString();
  if (!(await fs.exists(HOME))) return { cards: [], plan: null, state: {}, pendingRequests: [], results: [], progress: null, missing: true, loadedAt };
  const cards = [];
  for (const e of await list(fs, `${HOME}/posts`)) {
    if (!e.isDirectory || !/^p\d+$/.test(e.name)) continue;
    try { cards.push(await readJson(fs, `${HOME}/posts/${e.name}/card.json`)); } catch { /* unreadable card: skip, others still show */ }
  }
  cards.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || a.id.localeCompare(b.id));
  const plans = [];
  for (const e of await list(fs, `${HOME}/plan`)) {
    if (!e.isFile || !e.name.endsWith(".json")) continue;
    try { plans.push(await readJson(fs, `${HOME}/plan/${e.name}`)); } catch { /* skip */ }
  }
  plans.sort((a, b) => a.start.localeCompare(b.start));
  const today = day(new Date());
  const plan = plans.find(p => p.start <= today && today <= p.end) ?? plans.at(-1) ?? null;
  let state = {};
  try { state = await readJson(fs, `${HOME}/state.json`); } catch { /* no state yet */ }
  const pendingRequests = [];
  for (const e of await list(fs, `${HOME}/requests`)) {
    if (!e.isFile || !e.name.endsWith(".json")) continue;
    try { const r = await readJson(fs, `${HOME}/requests/${e.name}`); pendingRequests.push({ file: e.name, card: r.card ?? "", kind: r.kind }); } catch { /* skip */ }
  }
  let results = [];
  try { if (await fs.exists(`${HOME}/results.md`)) results = parseResults(await fs.readFile(`${HOME}/results.md`, "utf8")); } catch { /* no numbers yet */ }
  let progress = null;
  try { progress = await readJson(fs, `${HOME}/progress.json`); } catch { /* no progress yet */ }
  return { cards, plan, state, pendingRequests, results, progress, missing: false, loadedAt };
}

/** Re-reads card.json, applies the change, writes tmp, re-checks, renames. Throws "stale: ..." if Claude wrote meanwhile. */
export async function setStatus(desktop, card, to, { note, waitingOn } = {}) {
  const fs = desktop.fs;
  const file = `${HOME}/posts/${card.id}/card.json`;
  const before = await readJson(fs, file);
  const next = applyStatus(before, to, { by: "app", now: new Date(), note, waitingOn, expectedFrom: card.status });
  const tmp = `${file}.app.tmp`; // fixed name: refused writes overwrite it, never pile up
  await fs.writeFile(tmp, JSON.stringify(next, null, 2) + "\n", "utf8");
  const now = await readJson(fs, file);
  if (now.status !== before.status || now.history.length !== before.history.length)
    throw new Error(`stale: card is ${now.status}, expected ${card.status}`);
  await fs.rename(tmp, file);
  return next;
}

export async function queueRequest(desktop, { kind, card = "", text = "" }, d = new Date()) {
  const base = `${day(d).replaceAll("-", "")}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-${card || "studio"}-${kind}`;
  await desktop.fs.mkdir(`${HOME}/requests`, { recursive: true });
  let name = `${base}.json`;
  for (let n = 2; (await desktop.fs.exists(`${HOME}/requests/${name}`)) || (await desktop.fs.exists(`${HOME}/requests/done/${name}`)); n++) name = `${base}-${n}.json`;
  await desktop.fs.writeFile(`${HOME}/requests/${name}`, JSON.stringify({ kind, card, text, at: d.toISOString(), by: "app" }, null, 2) + "\n", "utf8");
  return name;
}

/** Opens a new Claude Code session in Claude Desktop with `prompt` typed in, not sent (claude://code/new, support.claude.com 14729294). */
export async function openClaudeCode(desktop, prompt) {
  const url = `claude://code/new?q=${encodeURIComponent(prompt)}`; // encoded: no quotes or spaces reach the shell
  const win = (await desktop.os.platform()) === "win32";
  const r = await desktop.childProcess.exec(win ? `start "" "${url}"` : `open "${url}"`, { timeout: 10000 });
  if (r.code !== 0) throw new Error(`open failed: ${r.stderr || r.code}`);
}

export async function appendTaste(desktop, cardId, verdict, note) {
  const fs = desktop.fs;
  const file = `${HOME}/taste.md`;
  await fs.mkdir(HOME, { recursive: true });
  const old = (await fs.exists(file)) ? await fs.readFile(file, "utf8") : "";
  const head = old.includes("## Апп-аас") ? "" : `${old && !old.endsWith("\n") ? "\n" : ""}${old ? "\n" : ""}## Апп-аас\n`;
  const tail = old.includes("## Апп-аас") && !old.endsWith("\n") ? "\n" : "";
  await fs.appendFile(file, `${tail}${head}- ${day(new Date())} · ${cardId} · ${verdict} · "${note}"\n`, "utf8");
}

/** @param {File[]} files */
export async function saveFootage(desktop, cardId, files) {
  const big = files.find(f => f.size > MAX_FOOTAGE);
  if (big) throw new Error(`"${big.name}" 500 MB-аас том байна. Файлыг Finder эсвэл Explorer-ээр ~/.goat-academy/raw/ хавтас руу шууд хуулна уу.`);
  const dir = `${HOME}/posts/${cardId}/raw`;
  await desktop.fs.mkdir(dir, { recursive: true });
  const saved = [];
  for (const f of files) {
    const p = `${dir}/${f.name.replace(/[\\/]/g, "_")}`;
    await desktop.fs.writeFile(p, new Uint8Array(await f.arrayBuffer()));
    saved.push(p);
  }
  return saved;
}

/** A post's slide images, sorted by name, as full paths. No slides folder reads as none. */
export const slidePaths = async (desktop, id) => (await desktop.fs.readdir(`${HOME}/posts/${id}/slides`).catch(() => []))
  .filter(e => e.isFile && /\.(png|jpe?g|webp)$/i.test(e.name)).map(e => `${HOME}/posts/${id}/slides/${e.name}`).sort();

export async function readPreview(desktop, path) {
  const ext = path.split(".").pop().toLowerCase();
  const mime = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" }[ext] ?? "application/octet-stream";
  return `data:${mime};base64,${await desktop.fs.readFile(path, "base64")}`;
}

const KEY = "goat-studio-board";
export function cacheBoard(board) { try { localStorage.setItem(KEY, JSON.stringify(board)); } catch { /* storage may be blocked */ } }
export function cachedBoard() { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } }
