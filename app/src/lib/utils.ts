import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Card and plan values come from files: anything that is not a string renders as text, never crashes React. */
export const s = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v))

/** The plan's angle number (1-3) for a card's angle; 0 when it matches none. Always show the name or number next to the colour. */
export function angleNo(plan: any, angle: unknown): number {
  const a = s(angle).trim().toLowerCase()
  const i = (Array.isArray(plan?.angles) ? plan.angles : []).findIndex((x: unknown) => s(x).trim().toLowerCase() === a)
  return i >= 0 && i < 3 ? i + 1 : 0
}
/** Colour per angleNo; 0 (no plan angle) is muted. Use with style={{...}}, e.g. color-mix(in oklab, ANGLE[n] 20%, var(--card)). */
export const ANGLE = ["var(--muted-foreground)", "var(--angle-1)", "var(--angle-2)", "var(--angle-3)"]
