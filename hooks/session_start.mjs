#!/usr/bin/env node
// GOAT Academy SessionStart hook. Reads the studio folder and tells Claude what is waiting.
// Never fails a session: main() catches everything, prints JSON or nothing, exits 0.
import { readFile, readdir, stat } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { readCards, readState, writeState } from "../scripts/cards.mjs";
import { SETUP_STEPS } from "../scripts/lib/card-core.mjs";
import { localToday, addDays, canUpload } from "../scripts/lib/pace.mjs";

export { SETUP_STEPS };
const MAX_GUIDED_SESSIONS = 3;
const exists = p => stat(p).then(() => true, () => false);
const pluginJson = join(dirname(fileURLToPath(import.meta.url)), "..", ".claude-plugin", "plugin.json");

async function firstSession(home, state) {
  const count = Number(state.guided_sessions ?? 0) + 1;
  if (count > MAX_GUIDED_SESSIONS) return null;
  try { await writeState({guided_sessions: count}, home); } catch { /* never block a session over state */ }
  if (count === 1)
    return "This is the member's FIRST session since installing the GOAT Academy content studio plugin. " +
      "Before anything else, greet them warmly in Mongolian (2-3 sentences: it researches viral formats, " +
      "makes their posts and schedules them on Instagram and TikTok) and invite them to start /goat-setup. " +
      "Describe the first sitting: about an hour to a 4-week plan and a finished first week. " +
      "If they agree, invoke goat-setup.";
  return `This is session ${count} of ${MAX_GUIDED_SESSIONS} since the member installed the GOAT Academy plugin, ` +
    "and setup is not started. In your first reply add ONE short Mongolian line saying /goat-setup starts it. " +
    "Then help with what they asked. Do not push if they decline.";
}

async function pendingRequests(home) {
  try { return (await readdir(join(home, "requests"), {withFileTypes: true})).filter(e => e.isFile() && e.name.endsWith(".json")).length; }
  catch { return 0; }
}

async function latestPlanEnd(home) {
  try {
    const files = (await readdir(join(home, "plan"))).filter(f => f.endsWith(".json")).sort();
    for (const f of files.reverse()) {
      try { const p = JSON.parse(await readFile(join(home, "plan", f), "utf8")); if (p.end) return p.end; } catch { /* skip bad plan */ }
    }
  } catch { /* no plan folder */ }
  return null;
}

export async function decide(home, now) {
  const hasProfile = await exists(join(home, "profile.md"));
  let state = {};
  try { state = await readState(home); } catch { /* corrupt state: treat as empty, never overwrite it */ }
  if (!hasProfile) {
    // A saved paste in sources/ means step 1 was started: a resume, not a new guided session.
    // An empty folder or a lone setup_steps key (e.g. app skipped from /goat-studio) is not.
    let saved = [];
    try { saved = (await readdir(join(home, "sources"))).filter(n => !n.startsWith(".") && n !== "Thumbs.db"); } catch { /* no sources folder */ }
    if (saved.length)
      return 'The first sitting stopped inside "business" (no profile.md yet). Offer in one Mongolian line to continue /goat-setup; it resumes there and re-asks nothing already saved. If the member declines, don\'t push.';
    return firstSession(home, state);
  }

  const notes = [];
  const steps = state.setup_steps;
  const missing = steps ? SETUP_STEPS.find(s => !steps[s]) : SETUP_STEPS[0];
  const setupFinished = !!steps && !missing;
  const today = localToday(now);
  const autonomous = state.mode === "autonomous";

  if (!setupFinished)
    notes.push(`The first sitting stopped before "${missing}". Offer in one Mongolian line to continue /goat-setup; it resumes there.`);

  const nReq = await pendingRequests(home);
  if (nReq) notes.push(`${nReq} request${nReq > 1 ? "s" : ""} from the GOAT студи app ${nReq > 1 ? "are" : "is"} waiting: tell the member in one Mongolian line, then run goat-make step 1 first.`);

  let cards = [];
  try { cards = await readCards(home); } catch { /* no cards */ }
  const waiting = cards.filter(c => c.status === "waiting" || c.status === "failed");
  if (waiting.length)
    notes.push(`${waiting.length} post${waiting.length > 1 ? "s" : ""} wait on the member: ` +
      waiting.map(c => `${c.id} (${c.status}): ${c.waiting_on ?? "failed, needs a look"}`).join("; ") + ". Ask them in Mongolian.");

  if (setupFinished) {
    const end = await latestPlanEnd(home);
    if (!end || end <= addDays(today, 7))
      notes.push(autonomous
        ? "The content plan is due (none, or it ends within 7 days) and the member granted autonomous mode. Unless they asked for something else, tell them in one Mongolian line, then run goat-plan."
        : "The content plan is due (none, or it ends within 7 days). Offer in one Mongolian line to plan the next 4 weeks now (/goat-plan).");
    const soon = addDays(today, 10);
    const toUpload = cards.filter(c => c.status === "approved" && c.date <= soon &&
      Object.entries(c.uploaded ?? {}).some(([e, v]) => v === null && canUpload(state, e, now).ok));
    if (toUpload.length)
      notes.push(`${toUpload.length} approved post${toUpload.length > 1 ? "s wait" : " waits"} for upload: offer /goat-schedule in one Mongolian line.`);
    const dueIdeas = cards.filter(c => c.status === "idea" && c.date && c.date <= addDays(today, 3));
    if (dueIdeas.length)
      notes.push(`${dueIdeas.length} idea post${dueIdeas.length > 1 ? "s are" : " is"} dated within 3 days (${dueIdeas.map(c => c.id).join(", ")}). Offer in one Mongolian line to prepare them with /goat-week.`);
  }

  try {
    const report = join(home, "autopilot", "last-run.md");
    const d = new Date((await stat(report)).mtime), seen = state.autopilot_report_seen;
    const mtime = localToday(d);
    if (seen !== mtime)
      notes.push(`The GOAT autopilot ran while the member was away. In your first reply, summarize ${report} in 2-4 Mongolian lines (what was made, uploaded, what needs them), then set autopilot_report_seen to "${mtime}" in state.json.`);
  } catch { /* no report */ }

  if (setupFinished && (state.mode ?? "learning") === "learning" && !state.autonomy_asked &&
      cards.filter(c => ["approved", "scheduled", "posted"].includes(c.status)).length >= 8)
    notes.push("The member has 8 approved posts, so learning mode is over. Show what was learned and ask once, in Mongolian, whether the studio may run on its own (autonomy), as goat-make's Before you start section describes.");

  try {
    const version = JSON.parse(await readFile(pluginJson, "utf8")).version;
    if (state.app_url && state.app_version !== version)
      notes.push(`The plugin is version ${version} but the member's GOAT студи app is ${state.app_version ?? "unknown"}. Offer in one Mongolian line to update the app with /goat-studio, and say that after the update the app asks for access once more («Эрх өгөх»).`);
  } catch { /* no plugin.json */ }

  return notes.length ? notes.join(" ") : null;
}

async function main() {
  try {
    const home = process.env.GOAT_HOME || join(homedir(), ".goat-academy");
    const msg = await decide(home, new Date());
    if (msg) console.log(JSON.stringify({hookSpecificOutput: {hookEventName: "SessionStart",
      additionalContext: "[GOAT Academy plugin] Speak to the member in Mongolian. " + msg}}));
  } catch { /* never fail a session start */ }
  process.exitCode = 0;
}

const isMain = () => { try { return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } };
if (isMain()) main();
