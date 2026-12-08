import { readFile, writeFile, rename, mkdir, readdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { homedir } from "node:os";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SETUP_STEPS, newCard, applyStatus, changeMedia, boardSummary, markUploaded, moveCard } from "./lib/card-core.mjs";
import { planSlots, checkPace, canUpload, logUpload, localToday } from "./lib/pace.mjs";

export const GOAT_HOME = process.env.GOAT_HOME || join(homedir(), ".goat-academy");
// Resolve per call so tests/app can pass a home; default is GOAT_HOME.
const postsDir = home => join(home, "posts");

export async function writeJsonAtomic(file, obj) {
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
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
  let txt;
  try { txt = await readFile(join(home, "state.json"), "utf8"); }
  catch (e) { if (e.code === "ENOENT") return {}; throw new Error(`state.json unreadable: ${e.message}`); }
  try { return JSON.parse(txt); } catch (e) { throw new Error(`state.json unreadable: ${e.message}`); }
}
// Re-reads card.json just before the rename; refuses if status/history moved since `before` was read.
export async function updateCard(id, home, change, expectedFrom, beforeWrite) {
  const before = await readCard(id, home);
  const next = change(before);
  if (beforeWrite) await beforeWrite();
  const now = await readCard(id, home);
  if (now.status !== before.status || now.history.length !== before.history.length)
    throw new Error(`stale: card is ${now.status}, expected ${expectedFrom ?? before.status}`);
  await writeCard(next, home);
  return next;
}
export async function writeState(state, home = GOAT_HOME) {
  await mkdir(home, {recursive: true});
  await writeJsonAtomic(join(home, "state.json"), {...(await readState(home)), ...state});
}

function opts(argv) {
  const o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--json") o.json = true;
    else if (argv[i] === "--skipped") o.skipped = true;
    else if (argv[i].startsWith("--")) {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new Error(`${argv[i - 1]} needs a value`);
      o[argv[i - 1].slice(2)] = v;
    }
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
    await updateCard(id, home, c => applyStatus(c, to, {by: o.by, now, note: o.note, waitingOn: o["waiting-on"], expectedFrom: o.expect}), o.expect);
  } else if (cmd === "media") {
    const [id, media] = pos;
    if (!id || !media || !o.platforms || !o.by) throw new Error("usage: media <id> <media> --platforms a,b --by <who> [--note t]");
    await updateCard(id, home, c => changeMedia(c, media, o.platforms.split(","), {by: o.by, now, note: o.note}));
  } else if (cmd === "move") {
    const [id, date] = pos;
    if (!id || !date || !o.by) throw new Error("usage: move <id> <YYYY-MM-DD> --by <who>");
    const others = (await readCards(home)).filter(x => x.id !== id && x.date && !["skipped", "posted"].includes(x.status));
    await updateCard(id, home, c => {
      const next = moveCard(c, date, {by: o.by, now});
      const problems = checkPace([...others, next].map(x => ({date: x.date, times: x.times ?? {}})));
      if (problems.length) throw new Error(problems.join("\n"));
      return next;
    });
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
  } else if (cmd === "plan-slots") {
    if (!o.start || !o["per-week"] || !o.events) throw new Error("usage: plan-slots --start D [--weeks 4] --per-week N --events meta,tiktok");
    console.log(JSON.stringify(planSlots({start: o.start, weeks: Number(o.weeks ?? 4), perWeek: Number(o["per-week"]), events: o.events.split(",")}), null, 2));
  } else if (cmd === "check-pace") {
    const cards = (await readCards(home)).filter(c => c.date && !["skipped", "posted"].includes(c.status));
    const problems = checkPace(cards.map(c => ({date: c.date, times: c.times ?? {}})));
    problems.forEach(p => console.log(p));
    if (problems.length) process.exitCode = 1;
  } else if (cmd === "can-upload") {
    if (!pos[0]) throw new Error("usage: can-upload <event>");
    const r = canUpload(await readState(home), pos[0], now);
    console.log(`left ${r.left}${r.reason ? " " + r.reason : ""}`);
    if (!r.ok) process.exitCode = 1;
  } else if (cmd === "uploaded") {
    const [id, event, publishAt] = pos;
    if (!id || !event || !publishAt || !o.by) throw new Error("usage: uploaded <id> <event> <publish_at> --by <who>");
    await updateCard(id, home, c => markUploaded(c, event, publishAt, {by: o.by, now}));
    // Card first: if it throws, the log gets no entry.
    await writeState({upload_log: logUpload(await readState(home), {card: id, event, publish_at: publishAt}, now).upload_log}, home);
  } else if (cmd === "step") {
    const key = pos[0];
    if (!SETUP_STEPS.includes(key)) throw new Error(`usage: step <${SETUP_STEPS.join("|")}> [--skipped]`);
    const prev = (await readState(home)).setup_steps ?? {};
    await writeState({setup_steps: {...prev, [key]: o.skipped ? "skipped" : localToday(now)}}, home);
    console.log(`${key} ${o.skipped ? "skipped" : "done"}`);
  } else throw new Error("usage: cards.mjs new|step|set|media|list|board|move|plan-slots|check-pace|can-upload|uploaded");
}

const isMain = () => { try { return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } };
if (isMain()) {
  main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
}
