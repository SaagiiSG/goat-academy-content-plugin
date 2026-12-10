// Plan weeks and results.md numbers. Plain JS so node --test can import it.
const p2 = n => String(n).padStart(2, "0");
export const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; // local date
const parse = v => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof v === "string" ? v : "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};

/** Which 7-day window, counted from `anchor`, holds `date` (both YYYY-MM-DD). null if either is unreadable. */
export function weekIndex(anchor, date) {
  const a = parse(anchor), d = parse(date);
  return a && d ? Math.floor(Math.round((d - a) / 864e5) / 7) : null; // round: a DST day is 23 or 25 h
}

/** The 7 dates of window `i` from `anchor`. */
export function weekDays(anchor, i) {
  const a = parse(anchor);
  return a ? Array.from({ length: 7 }, (_, k) => ymd(new Date(a.getFullYear(), a.getMonth(), a.getDate() + i * 7 + k))) : [];
}

/** "1,234" → 1234, "1.2K" → 1200, "3M" → 3000000; blank or unreadable → null (shown as "—", never 0). */
export function num(v) {
  const m = /^(\d[\d.,]*)([km]?)$/i.exec(String(v ?? "").replace(/\s/g, ""));
  if (!m) return null;
  const k = { k: 1e3, m: 1e6 }[m[2].toLowerCase()] ?? 1;
  const n = Number(k === 1 ? m[1].replace(/,/g, "") : m[1].replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * k) : null;
}

const COLS = ["views48", "views7", "likes", "comments", "saves"];

/**
 * Rows of goat-review's results.md:
 * | date | platform | card id | format | idea id | hook | views 48h | views 7d | likes | comments | saves | notes |
 * shortcut: a "|" inside a hook shifts the cells after it; escape it in goat-review if that ever shows up.
 */
export function parseResults(md) {
  const rows = [];
  for (const line of String(md ?? "").split("\n")) {
    const c = line.trim().replace(/^\||\|$/g, "").split("|").map(x => x.trim());
    if (!line.trim().startsWith("|") || !parse(c[0])) continue; // header, separator, prose
    const row = { date: c[0], platform: c[1] ?? "", card: c[2] ?? "" };
    COLS.forEach((k, i) => (row[k] = num(c[6 + i])));
    rows.push(row);
  }
  return rows;
}

/** One row per week from the first week with a post (at most 26 back) through the week holding `today`. */
export function weekStats(cards, results, anchor, today) {
  const now = weekIndex(anchor, today);
  if (now == null) return [];
  const at = x => weekIndex(anchor, x.date);
  const seen = [...cards, ...results].map(at).filter(i => i != null && i <= now);
  if (!seen.length) return [];
  const out = [];
  for (let i = Math.max(Math.min(...seen), now - 25); i <= now; i++) {
    const cs = cards.filter(c => at(c) === i && c.status !== "skipped");
    const rs = results.filter(r => at(r) === i);
    const days = weekDays(anchor, i);
    const row = { i, start: days[0], end: days[6], planned: cs.length, posted: cs.filter(c => c.status === "posted").length };
    for (const k of COLS) row[k] = rs.some(r => r[k] != null) ? rs.reduce((a, r) => a + (r[k] ?? 0), 0) : null;
    out.push(row);
  }
  return out;
}
