// Өнөөдөр view logic: which card leads, when the next post goes out, today's pace. Plain JS so node --test can import it.
import { canUpload, MAX_UPLOADS_PER_DAY } from "../../scripts/lib/pace.mjs";
import { ymd } from "./weeks.mjs";

/** The hero's cards: waiting and failed (they need the member), else the next draft to approve, else none. Cards arrive sorted by date (loadBoard). */
export function heroCards(cards) {
  const need = cards.filter(c => c.status === "waiting" || c.status === "failed");
  return need.length ? need : cards.filter(c => c.status === "draft").slice(0, 1);
}

/** The soonest publish time still ahead, over cards that can still go out (not posted, skipped or failed): {card, at} or null. */
export function nextPost(cards, now = new Date()) {
  let best = null;
  for (const c of cards)
    if (!["posted", "skipped", "failed"].includes(c.status))
      for (const v of Object.values(c.times ?? {})) {
        const at = new Date(`${c.date}T${v}`); // "2026-12-09T12:30" is local time; anything unreadable is NaN and never wins
        if (at > now && !(best?.at <= at)) best = { card: c, at };
      }
  return best;
}

/** Whole days, hours and minutes left until `at` (in the future). */
export function left(at, now = new Date()) {
  const m = Math.floor((at - now) / 6e4);
  return { d: Math.floor(m / 1440), h: Math.floor(m / 60) % 24, m: m % 60 };
}

/** How many of the three steps (draft, approve, schedule) a card has behind it. */
export const stepsDone = status => ({ draft: 1, approved: 2, failed: 2, scheduled: 3 })[status] ?? 0;

/** Today's uploads, and whether every upload may run now (pace.mjs decides; reason says why not). Reading pauses too. */
export function pace(state, now = new Date()) {
  const st = Object(state); // null or a stray value from state.json reads as empty
  const checks = ["meta", "tiktok"].map(e => canUpload(st, e, now));
  return {
    used: MAX_UPLOADS_PER_DAY - checks[0].left,
    ok: checks.every(x => x.ok),
    reason: checks.find(x => !x.ok)?.reason ?? "",
    read: Object.entries(st.read_cooldown_until ?? {}).filter(([, v]) => new Date(v) > now),
  };
}

/** The progress note while a run is live or under 15 minutes old; older notes are stale and read as null. */
export const freshProgress = (progress, running, now = new Date()) =>
  progress && (running || now - new Date(progress.at) < 15 * 6e4) ? progress : null;

const addDays = (d, n) => ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); // hooks/session_start.mjs has the same helper; today.mjs must not import hooks/

/**
 * The one thing to do next, in spec 5.6 order. Cards arrive sorted by date. `send` is stdin text for the primary button,
 * `code` a prompt for Claude Code; either may be "". Only ISO-dated cards take part in date rules ("soon" never matches).
 */
export function nextStep(cards, { progress, running, state, now = new Date() }) {
  const today = ymd(now), soon = addDays(now, 10), in3 = addDays(now, 3);
  const dated = c => /^\d{4}-\d{2}-\d{2}$/.test(c.date ?? "");
  const step = (kind, card = null, o = {}) => ({ kind, card, progress: null, locked: false, send: "", code: "", ...o });

  const fresh = freshProgress(progress, running, now);
  if (fresh || running)
    return step("working", cards.find(c => c.id === fresh?.card) ?? null, { progress: fresh, locked: !running });

  const draft = cards.find(c => c.status === "draft");
  if (draft) return step("draft", draft);

  const up = cards.find(c => c.status === "approved" && c.date <= soon && // same filter as the session hook's upload nudge
    Object.entries(c.uploaded ?? {}).some(([e, v]) => v === null && canUpload(state, e, now).ok));
  if (up) return state?.upload_browser === "helper"
    ? step("upload", up, { send: `${up.id}-ийг байршуул (goat-schedule)` })
    : step("upload", up, { code: "/goat-schedule" });

  const failed = cards.find(c => c.status === "failed" && dated(c) && c.date <= today);
  if (failed) return step("failed", failed, { send: `${failed.id}-ийг дахин оролд` });

  const waiting = cards.find(c => c.status === "waiting" && c.date === today);
  if (waiting) return step("waiting", waiting);

  const ideas = cards.filter(c => c.status === "idea" && dated(c));
  const make = ideas.find(c => c.date <= today) ?? ideas.find(c => c.date <= in3);
  if (make) return step("make", make, { send: `/goat-make ${make.id}` });

  const next = ideas.find(c => c.date > today) ?? null;
  return step("done", next, { send: next ? `/goat-make ${next.id}` : "" });
}
