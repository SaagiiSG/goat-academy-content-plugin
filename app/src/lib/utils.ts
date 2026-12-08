import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Card and plan values come from files: anything that is not a string renders as text, never crashes React. */
export const s = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v))
