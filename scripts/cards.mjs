import { readFile, writeFile, rename, mkdir, readdir, unlink } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { homedir } from "node:os";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SETUP_STEPS, newCard, applyStatus, changeMedia, boardSummary, markUploaded, moveCard, dropEvent, clearUploads } from "./lib/card-core.mjs";
import { planSlots, checkPace, canUpload, logUpload, localToday } from "./lib/pace.mjs";

export const GOAT_HOME = process.env.GOAT_HOME || join(homedir(), ".goat-academy");
// Resolve per call so tests/app can pass a home; default is GOAT_HOME.
const postsDir = home => join(home, "posts");

// Writes a unique tmp file, runs `check` (throw to refuse) before every rename attempt, then renames. A refused or failed write removes its own tmp.
export async function writeJsonAtomic(file, obj, check, rn = rename) {
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(tmp, JSON.stringify(obj, null, 2) + "\n");
  try {
    for (let i = 0; ; i++) {
      if (check) await check(); // again before each retry: the card may have moved while we waited
      try { await rn(tmp, file); break; }
      catch (e) { // Windows: an antivirus scan or the app reading the file locks it for a moment
        if (i >= 3 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e;
        await new Promise(r => setTimeout(r, 100));
      }
    }
  } catch (e) { await unlink(tmp).catch(() => {}); throw e; }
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
// Claims the next free id by creating its folder (no `recursive`), so two parallel `new` calls never share one.
export async function nextId(home = GOAT_HOME) {
  await mkdir(postsDir(home), {recursive: true});
  for (let n = Math.max(0, ...(await ids(home)).map(n => Number(n.slice(1)))) + 1; ; n++) {
    const id = "p" + String(n).padStart(4, "0");
    try { await mkdir(join(postsDir(home), id)); return id; }
    catch (e) { if (e.code !== "EEXIST") throw e; }
  }
}
export async function readState(home = GOAT_HOME) {
  let txt;
  try { txt = await readFile(join(home, "state.json"), "utf8"); }
  catch (e) { if (e.code === "ENOENT") return {}; throw new Error(`state.json unreadable: ${e.message}`); }
  try { return JSON.parse(txt); } catch (e) { throw new Error(`state.json unreadable: ${e.message}`); }
}
// Writes the tmp file, re-reads card.json, then renames; refuses if status/history moved since `before` was read.
export async function updateCard(id, home, change, expectedFrom, beforeWrite) {
  const before = await readCard(id, home);
  const next = change(before);
  // shortcut: a write that lands between the re-read and the rename is still lost; add a lock file if that ever shows up.
  await writeJsonAtomic(join(postsDir(home), id, "card.json"), next, async () => {
    if (beforeWrite) await beforeWrite();
    const now = await readCard(id, home);
    if (now.status !== before.status || now.history.length !== before.history.length)
      throw new Error(`stale: card is ${now.status}, expected ${expectedFrom ?? before.status}`);
  });
  return next;
}
// The upload already happened in the browser, so the log is written first: the pace count must never miss it.
export async function recordUpload(id, event, publishAt, {by, now}, home = GOAT_HOME, beforeWrite) {
  markUploaded(await readCard(id, home), event, publishAt, {by, now}); // validate before logging
  await writeState({upload_log: logUpload(await readState(home), {card: id, event, publish_at: publishAt}, now).upload_log}, home);
  try { await updateCard(id, home, c => markUploaded(c, event, publishAt, {by, now}), undefined, beforeWrite); }
  catch (e) { throw new Error(`logged; card not updated: ${e.message}. Run uploaded again; do not upload again.`); }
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
    else if (argv[i] === "--clear-uploads") o.clearUploads = true;
    else if (argv[i] === "--paid") o.paid = true;
    else if (argv[i] === "--clear") o.clear = true;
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
    const draft = newCard(fields, {id: null, by: o.by ?? "claude", now}); // validate before an id folder is claimed
    const card = {...draft, id: await nextId(home)};
    await writeCard(card, home);
    console.log(card.id);
  } else if (cmd === "set") {
    const [id, to] = pos;
    if (!id || !to || !o.by) throw new Error("usage: set <id> <status> --by <who> [--note t] [--waiting-on t] [--expect s] [--clear-uploads]");
    if (o.clearUploads && to !== "failed") throw new Error("--clear-uploads goes only with failed");
    await updateCard(id, home, c => o.clearUploads
      ? clearUploads(c, {by: o.by, now, note: o.note, expectedFrom: o.expect})
      : applyStatus(c, to, {by: o.by, now, note: o.note, waitingOn: o["waiting-on"], expectedFrom: o.expect}), o.expect);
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
    await recordUpload(id, event, publishAt, {by: o.by, now}, home);
  } else if (cmd === "drop-event") {
    const [id, event] = pos;
    if (!id || !event || !o.by) throw new Error("usage: drop-event <id> <event> --by <who> [--note t]");
    await updateCard(id, home, c => dropEvent(c, event, {by: o.by, now, note: o.note}));
  } else if (cmd === "step") {
    const key = pos[0];
    if (!SETUP_STEPS.includes(key)) throw new Error(`usage: step <${SETUP_STEPS.join("|")}> [--skipped]`);
    const prev = (await readState(home)).setup_steps ?? {};
    await writeState({setup_steps: {...prev, [key]: o.skipped ? "skipped" : localToday(now)}}, home);
    console.log(`${key} ${o.skipped ? "skipped" : "done"}`);
  } else if (cmd === "progress") {
    const file = join(home, "progress.json");
    if (o.clear) { await unlink(file).catch(e => { if (e.code !== "ENOENT") throw e; }); return; }
    const [card, n, total, label] = pos, [nn, tt] = [Number(n), Number(total)];
    if (!card || !label || !Number.isInteger(nn) || !Number.isInteger(tt) || nn < 1 || nn > tt) throw new Error("usage: progress <id> <n> <total> <label> [--paid] | progress --clear");
    await mkdir(home, {recursive: true});
    await writeJsonAtomic(file, {card, n: nn, total: tt, label, paid: !!o.paid, at: now.toISOString()});
  } else throw new Error("usage: cards.mjs new|step|progress|set|media|list|board|move|plan-slots|check-pace|can-upload|uploaded|drop-event");
}

const isMain = () => { try { return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } };
if (isMain()) {
  main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
}
