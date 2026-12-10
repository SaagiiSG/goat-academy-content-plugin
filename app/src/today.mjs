// Өнөөдөр view logic: which card leads, when the next post goes out, today's pace. Plain JS so node --test can import it.
import { canUpload, MAX_UPLOADS_PER_DAY } from "../../scripts/lib/pace.mjs";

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
