// Month view logic. Plain JS so node --test can import it.
import { weekDays, weekIndex } from "./weeks.mjs";

/** The plan's weeks as dates (4 when the end is unreadable), its live cards by date, and which weekday columns hold no post in any week (drawn slim). */
export function monthGrid(start, end, cards) {
  const count = Math.max(1, (weekIndex(start, end) ?? 3) + 1);
  const weeks = Array.from({ length: count }, (_, i) => weekDays(start, i));
  const days = new Set(weeks.flat());
  /** @type {Record<string, any[]>} */
  const byDate = {};
  for (const c of cards) if (c.status !== "skipped" && days.has(c.date)) (byDate[c.date] ??= []).push(c);
  const slim = [0, 1, 2, 3, 4, 5, 6].map(k => !weeks.some(w => byDate[w[k]]));
  return { weeks, byDate, slim: slim.every(Boolean) ? slim.map(() => false) : slim }; // no posts at all: keep full columns
}

/** The post the panel opens on: the first waiting one, else the next from today, else the first. */
export const pickDefault = (list, today) => list.find(c => c.status === "waiting") ?? list.find(c => c.date >= today) ?? list[0];
