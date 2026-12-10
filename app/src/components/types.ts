import type { Action } from "@/components/CardSheet"
import type { Step } from "@/components/ChatPanel"

export type Post = Record<string, any>

/** What App hands every home view (Өнөөдөр, Сар, Стратеги). */
export type ViewProps = {
  plan: Post | null // plan/<start>.json: goal, avatar, angles[3], mix, posts_per_week, start, end
  cards: Post[] // every posts/<id>/card.json, sorted by date
  results: Post[] // results.md rows from goat-review (parseResults in weeks.mjs); [] until posts are live
  state: Post // state.json: upload_log, cooldown_until, read_cooldown_until, ...
  pending: Set<string> // card ids that already have a queued request
  canAct: boolean // false: read-only (no file access yet), so action buttons are disabled
  busy: (id: string) => boolean // a write for this card is in flight
  onOpen: (id: string) => void // opens the card sheet
  onAct: (c: Post, a: Action, text?: string, files?: File[]) => void // "answer" | "footage" | "approve" | "skip" | "change" | ...
  desktop: any // the desktop API with full access, else null: Өнөөдөр reads the draft's first slide
  chat: ChatHooks
  step: Step // nextStep(), computed once in App for the Өнөөдөр top card and the chat panel
}

/** progress.json from `cards.mjs progress`: goat-make's current step. */
export type Progress = { card: string; n: number; total: number; label: string; paid: boolean; at: string }

/** createChat's state (chat-run.mjs). */
export type ChatState = {
  status: "checking" | "idle" | "working" | "stopped" | "signedOut" | "unavailable"
  reason: "" | "noBinary" | "notMac" | "noAuto" | "spawnFail"
  envWarn: boolean
  messages: { role: "me" | "claude" | "app"; text: string; at: string; kind?: "next" }[]
  activity: string
  needsCode: string | null
  turnAt?: string // chat.json turn_at: when our current or last turn was sent (ISO)
  endedAt?: string // chat.json ended_at: when it ended (a result, our stop or an exit)
}

/** What the views use to reach the chat panel. */
export type ChatHooks = {
  activity: string
  send: (text: string) => void
  prefill: (text: string) => void
  openCode: (prompt: string) => void
  focusQuestion: (id: string) => void
}
