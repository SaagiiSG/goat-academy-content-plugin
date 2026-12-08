import { readFile, writeFile, rename, mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
import { newCard, applyStatus, boardSummary } from "./lib/card-core.mjs";

export const GOAT_HOME = process.env.GOAT_HOME || join(homedir(), ".goat-academy");
// Resolve per call so tests/app can pass a home; default is GOAT_HOME.
const postsDir = home => join(home, "posts");

export async function writeJsonAtomic(file, obj) {
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(obj, null, 2) + "\n");
  await rename(tmp, file);
}
export async function readCard(id, home = GOAT_HOME) {
  return JSON.parse(await readFile(join(postsDir(home), id, "card.json"), "utf8"));
}
export async function writeCard(card, home = GOAT_HOME) {
  await mkdir(join(postsDir(home), card.id), {recursive: true});
  await writeJsonAtomic(join(postsDir(home), card.id, "card.json"), card);
}
async function ids(home) {
  try { return (await readdir(postsDir(home))).filter(n => /^p\d+$/.test(n)); } catch { return []; }
}
export async function readCards(home = GOAT_HOME) {
  const cards = [];
  for (const id of await ids(home)) {
    try { cards.push(await readCard(id, home)); }
    catch (e) { console.error(`cards: skipped ${id}: ${e.message}`); }
  }
  return cards.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || a.id.localeCompare(b.id));
}
export async function nextId(home = GOAT_HOME) {
  const max = Math.max(0, ...(await ids(home)).map(n => Number(n.slice(1))));
  return "p" + String(max + 1).padStart(4, "0");
}
export async function readState(home = GOAT_HOME) {
  try { return JSON.parse(await readFile(join(home, "state.json"), "utf8")); } catch { return {}; }
}
export async function writeState(state, home = GOAT_HOME) {
  await mkdir(home, {recursive: true});
  await writeJsonAtomic(join(home, "state.json"), {...(await readState(home)), ...state});
}

function opts(argv) {
  const o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--json") o.json = true;
    else if (argv[i].startsWith("--")) o[argv[i].slice(2)] = argv[++i];
    else pos.push(argv[i]);
  }
  return {o, pos};
}
async function stdin() { let s = ""; for await (const c of process.stdin) s += c; return s; }

async function main(argv) {
  const [cmd, ...rest] = argv;
  const {o, pos} = opts(rest);
  const home = GOAT_HOME, now = new Date();
  if (cmd === "new") {
    const fields = JSON.parse(pos[0] === "-" ? await stdin() : await readFile(pos[0], "utf8"));
    const card = newCard(fields, {id: await nextId(home), by: o.by ?? "claude", now});
    await writeCard(card, home);
    console.log(card.id);
  } else if (cmd === "set") {
    const [id, to] = pos;
    if (!id || !to || !o.by) throw new Error("usage: set <id> <status> --by <who> [--note t] [--waiting-on t] [--expect s]");
    await writeCard(applyStatus(await readCard(id, home), to, {by: o.by, now, note: o.note, waitingOn: o["waiting-on"], expectedFrom: o.expect}), home);
  } else if (cmd === "list") {
    let cards = await readCards(home);
    if (o.status) cards = cards.filter(c => o.status.split(",").includes(c.status));
    if (o.plan) cards = cards.filter(c => c.plan === o.plan);
    if (o["due-days"]) {
      const d = new Date(now); d.setDate(d.getDate() + Number(o["due-days"]));
      const lim = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
      cards = cards.filter(c => c.date && c.date <= lim);
    }
    if (o.json) console.log(JSON.stringify(cards, null, 2));
    else for (const c of cards) console.log(`${c.id} ${c.date ?? "-"} ${c.status} ${c.media ?? "-"} "${c.hook_a ?? ""}"`);
  } else if (cmd === "board") {
    console.log(boardSummary(await readCards(home)));
  } else throw new Error("usage: cards.mjs new|set|list|board");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
}
