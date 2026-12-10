import { weekIndex, weekStats, ymd } from "../weeks.mjs"
import { Card } from "@/components/ui/card"
import { dayLabel, firstTime, PostMeta } from "@/components/Board"
import { cn, s } from "@/lib/utils"
import { t } from "@/copy"

type Post = Record<string, any>
type Open = (id: string) => void
export const live = (cards: Post[]) => cards.filter((c) => c.status !== "skipped")
export const fmt = (n: number | null) => (n == null ? "—" : n.toLocaleString("mn-MN"))
export const short = (d: string) => d.slice(5).replace("-", ".")
export const MISSIONS = ["attract", "nurture", "position", "convert"]

/** Plan weeks: how many, and which one holds today (clamped into the plan). */
export function planWeeks(plan: Post | null) {
  const count = Math.max(1, (weekIndex(plan?.start, plan?.end) ?? 3) + 1)
  const now = weekIndex(plan?.start, ymd(new Date())) ?? 0
  return { count, now: Math.min(Math.max(now, 0), count - 1) }
}

export function Status({ c }: { c: Post }) {
  const hot = c.status === "waiting" || c.status === "failed"
  return (
    <span className={cn("flex items-center gap-1 text-xs whitespace-nowrap", hot ? "font-semibold text-primary" : "text-muted-foreground")}>
      {hot && <span className="size-1.5 rounded-full bg-primary" aria-hidden />}
      {t.status[c.status] ?? s(c.status)}
    </span>
  )
}

/** A post as one clickable row: when, hook, status. */
export function PostRow({ c, onOpen, withDay }: { c: Post; onOpen: Open; withDay?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(c.id)}
      className="flex w-full flex-col gap-1.5 rounded-lg bg-card p-2.5 text-left ring-1 ring-foreground/10 transition-shadow outline-none hover:ring-foreground/25 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
        <span>{withDay ? dayLabel(c.date) : firstTime(c)}</span>
        <Status c={c} />
      </span>
      <span className="line-clamp-3 text-sm leading-snug font-medium [overflow-wrap:anywhere]">{s(c.hook_a) || t.noHook}</span>
      <PostMeta c={c} />
    </button>
  )
}

export const Empty = ({ text }: { text: string }) => <p className="gutter pt-6 text-sm text-muted-foreground">{text}</p>

export function StatsView({ plan, cards, results }: { plan: Post | null; cards: Post[]; results: Post[] }) {
  const anchor = s(plan?.start) || cards.map((c) => s(c.date)).filter(Boolean).sort()[0]
  const rows: Post[] = anchor ? weekStats(cards, results, anchor, ymd(new Date())) : []
  if (!rows.length) return <Empty text={t.noStats} />
  const total = (k: string) => (rows.some((r) => r[k] != null) ? rows.reduce((a, r) => a + (r[k] ?? 0), 0) : null)
  const tiles: [string, number | null][] = [[t.posted, total("posted")], [t.views7, total("views7")], [t.likes, total("likes")], [t.comments, total("comments")]]
  const max = Math.max(0, ...rows.map((r) => r.views7 ?? 0))
  const cols: [string, string][] = [["planned", t.planned], ["posted", t.posted], ["views48", t.views48], ["views7", t.views7], ["likes", t.likes], ["comments", t.comments], ["saves", t.saves]]
  return (
    <div className="gutter flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pt-4 pb-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([label, n]) => (
          <Card key={label} size="sm" className="gap-1 px-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-2xl font-extrabold tabular-nums">{fmt(n)}</p>
          </Card>
        ))}
      </div>
      {max > 0 ? (
        <figure className="flex flex-col gap-2">
          <figcaption className="text-xs font-semibold">{t.viewsChart}</figcaption>
          <div className="flex h-36 items-end gap-2 border-b pb-px">
            {rows.map((r) => (
              <div key={r.i} className="group relative flex h-full flex-1 flex-col justify-end" tabIndex={0} aria-label={`${short(r.start)}: ${fmt(r.views7)}`}>
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-md ring-1 ring-foreground/10 group-hover:block group-focus:block tabular-nums">
                  {short(r.start)} – {short(r.end)} · {fmt(r.views7)}
                </span>
                {r.views7 != null && <div className="mx-auto w-full max-w-10 rounded-t bg-primary" style={{ height: `${Math.max(2, (r.views7 / max) * 100)}%` }} />}
              </div>
            ))}
          </div>
          <div className="flex gap-2 text-center text-xs text-muted-foreground tabular-nums">
            {rows.map((r) => <span key={r.i} className="flex-1">{short(r.start)}</span>)}
          </div>
        </figure>
      ) : (
        <p className="text-sm text-muted-foreground">{t.noResults}</p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm tabular-nums">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-3 font-medium">{t.views.week}</th>
              {cols.map(([k, label]) => <th key={k} className="py-2 pr-3 text-right font-medium">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r) => (
              <tr key={r.i} className="border-b">
                <td className="py-2 pr-3 whitespace-nowrap">{short(r.start)} – {short(r.end)}</td>
                {cols.map(([k]) => <td key={k} className="py-2 pr-3 text-right">{fmt(r[k])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
