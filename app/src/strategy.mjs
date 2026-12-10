// Strategy board groups, all counted from the cards. Plain JS so node --test can import it.
const str = v => (typeof v === "string" ? v : v == null ? "" : String(v)).trim();

/** Distinct non-empty key(card) values as [value, cards], most cards first (ties keep card order). */
export function groups(cards, key) {
  const m = new Map();
  for (const c of cards) {
    const k = str(key(c));
    if (k) m.set(k, [...(m.get(k) ?? []), c]);
  }
  return [...m].sort((a, b) => b[1].length - a[1].length);
}

/** Research evidence, or "" when the card has none ("unknown" is how goat-plan says none). */
export const evidence = v => (/^unknown$/i.test(str(v)) ? "" : str(v));
