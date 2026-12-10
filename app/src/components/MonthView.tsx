import { useState } from "react"
import { Check, ExternalLink } from "lucide-react"
import { monthGrid, pickDefault } from "../month.mjs"
import { ymd } from "../weeks.mjs"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { dayLabel, firstTime } from "@/components/Board"
import { Empty, fmt, short } from "@/components/Views"
import type { Post, ViewProps } from "@/components/types"
import { ANGLE, angleNo, cn, s } from "@/lib/utils"
import { t } from "@/copy"

// Lean on purpose: this view has a 6 KB share of the 150 KB build, so it reuses classes the app already ships.
const M = t.cMonth
// Dark text on an angle colour in both themes (the app's dark: variant also fires in light mode).
const INK = "light-dark(var(--foreground),var(--background))"
// Status bar order: [status, colour token, opacity].
const ST: [string, string, number?][] = [
  ["posted", "foreground"], ["scheduled", "foreground", 0.7], ["approved", "foreground", 0.45], ["waiting", "primary"],
  ["failed", "destructive"], ["draft", "foreground", 0.2], ["idea", "border"],
]
const H = "flex pt-4 text-muted-foreground"
const hot = (c: Post) => /waiting|failed/.test(c.status)

const Sq = ({ n }: { n: number }) => (
  <b className="rounded-md px-1" style={{ background: ANGLE[n], color: INK }}>{n || "–"}</b>
)

export function MonthView({ plan, cards, pending, canAct, busy, onOpen, onAct }: ViewProps) {
  const [sel, setSel] = useState("")
  const [text, setText] = useState("")
  const { weeks, byDate, slim } = monthGrid(s(plan?.start), s(plan?.end), cards)
  if (!plan || !weeks[0].length) return <Empty text={t.noPlan} />

  const today = ymd(new Date())
  const count = weeks.length, first = weeks[0][0]
  const list = weeks.flat().flatMap((d) => byDate[d] ?? [])
  const by = (f: (c: Post) => unknown) => list.filter(f).length
  const c = list.find((x) => x.id === sel) ?? pickDefault(list, today)
  const off = !canAct || busy(c?.id)
  const angles: [number, string][] = (Array.isArray(plan.angles) ? plan.angles : []).slice(0, 3).map((a: unknown, i: number) => [i + 1, s(a)])
  if (by((x) => !angleNo(plan, x.angle))) angles.push([0, t.otherAngle])
  const mix = plan.mix && typeof plan.mix === "object" ? plan.mix : {}

  return (
    <div className="gutter @container flex min-h-0 flex-1 gap-5 pb-4 [overflow-wrap:anywhere]">
      {/* The view's own width, not the window's: the chat panel takes 370 px of it. */}
      <aside className="hidden w-52 shrink-0 flex-col gap-2 overflow-y-auto border-r pr-3 text-xs @5xl:flex">
        <p className="text-muted-foreground">{t.goal}</p>
        <p className="text-2xl leading-snug font-semibold">{s(plan.goal) || t.noGoal}</p>
        <p className={H}>{t.avatar}</p>
        <p className="text-sm">{s(plan.avatar)}</p>
        <p className={H}>{t.angle}</p>
        {angles.map(([n, name]) => (
          <p key={n} className="flex gap-2"><Sq n={n} />{name}<b className="ml-auto">{by((x) => angleNo(plan, x.angle) === n)}</b></p>
        ))}
        <p className={H}>Mission<span className="ml-auto">{M.mixHead}</span></p>
        {Object.keys(mix).map((m) => {
          const p = Number(mix[m]) || 0, k = by((x) => s(x.mission) === m)
          return <p key={m} className="flex">{m}<b className="ml-auto">{p} / {k}</b></p>
        })}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-xs text-muted-foreground tabular-nums">
          {list.length} {t.posts} · {fmt(+plan.posts_per_week || null)} {M.perWeek} · {short(first)} – {short(s(plan.end) || weeks[count - 1][6])}
          {today < first && <b className="text-foreground"> · {t.today} {dayLabel(today)}</b>}
        </p>
        {/* One segment per status, as wide as its share, under its count: the band and its key in one. */}
        <div className="flex gap-1.5 text-sm text-muted-foreground tabular-nums">
          {ST.map(([k, col, o]) => {
            const n = by((x) => x.status === k)
            return n > 0 && (
              <span key={k} className="flex flex-col gap-1" style={{ flexGrow: n }}>
                <span><b className={cn("text-2xl font-semibold text-foreground", k === "waiting" && "text-primary")}>{n}</b> {t.status[k]}</span>
                <i className="rounded-md p-1" style={{ background: `var(--${col})`, opacity: o }} />
              </span>
            )
          })}
        </div>

        <div className="flex min-h-0 flex-1 gap-4 text-xs">
          <div
            // Wide plans (5+ posts a week) keep 100 px columns and scroll sideways instead of crushing the tiles.
            className="grid min-w-0 flex-1 gap-1.5 overflow-y-auto"
            style={{ gridTemplateColumns: slim.map((x) => (x ? "20px" : "minmax(100px,1fr)")).join(" "), gridTemplateRows: `auto repeat(${count},minmax(96px,1fr))` }}
          >
            {weeks[0].map((d, k) => <span key={k} className="truncate text-muted-foreground">{dayLabel(d).slice(0, slim[k] ? 2 : -8)}</span>)}
            {weeks.flat().map((d) => {
              const num = <span className={d === today ? "rounded-md bg-primary px-1.5 text-primary-foreground" : ""}>{+d.slice(8)}</span>
              return byDate[d] ? (
                <div key={d} className="flex min-h-0 flex-col gap-1">
                  {byDate[d].map((x) => {
                    const n = angleNo(plan, x.angle)
                    return (
                      <button
                        key={x.id}
                        type="button"
                        aria-pressed={x === c}
                        onClick={() => (setSel(x.id), setText(""))}
                        onDoubleClick={() => onOpen(x.id)}
                        style={{
                          outline: x === c ? "2px solid var(--foreground)" : "",
                          // Outline = idea, soft fill = in the works, solid = approved or later.
                          ...(/appr|sched|posted/.test(x.status) ? { background: ANGLE[n], color: INK }
                            : /draft|wait|fail/.test(x.status) ? { background: `color-mix(in oklab,${ANGLE[n]} 20%,var(--card))` }
                            : { boxShadow: `inset 0 0 0 1.5px ${ANGLE[n]}` }),
                        }}
                        className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden rounded-xl px-2.5 py-2 text-left"
                      >
                        <span className="flex w-full justify-between"><b className="text-base">{num}</b>{firstTime(x)}</span>
                        <span className="line-clamp-3 leading-snug">{s(x.hook_a) || t.noHook}</span>
                        <span className="mt-auto flex w-full items-center gap-1.5">
                          <Sq n={n} />{s(x.mission)}{hot(x) && <i className="ml-auto size-1.5 rounded-full bg-primary" />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ) : <span key={d} className="rounded-lg bg-muted/50 text-center text-muted-foreground">{num}</span>
            })}
          </div>

          {c && (
            <Card size="sm" className="w-64 shrink-0 gap-3 overflow-y-auto px-3">
              <p className="flex justify-between gap-2 text-sm font-semibold">
                {dayLabel(c.date) + (pending.has(c.id) ? ` · ${t.queued}` : "")}
                <span className={hot(c) ? "text-primary" : "text-muted-foreground"}>{t.status[c.status]}</span>
              </p>
              <p className="flex flex-col gap-1 text-base leading-snug font-semibold">
                {s(c.hook_a) || t.noHook}<span className="text-sm font-normal text-muted-foreground">{s(c.hook_b)}</span>
              </p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1.5 border-t pt-3">
                {[
                  [t.angle, s(c.angle)],
                  [t.format, s(c.format?.name)],
                  [t.desire, s(c.desire)],
                  [M.publish, Object.entries(c.times ?? {}).map(([e, v]) => `${t.platform[e] ?? e} ${s(v)}`).join(", ")],
                ].map(([k, v]) => v && [<dt key={k} className="text-muted-foreground">{k}</dt>, <dd key={k + 1}>{v}</dd>])}
              </dl>
              {c.status === "waiting" && (
                  <>
                    <p className="mt-auto flex flex-col gap-1 rounded-lg bg-background p-3 text-sm"><b className="text-xs text-primary">{t.question}</b>{s(c.waiting_on)}</p>
                    <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t.answerPh} disabled={off} className="min-h-0 shrink-0" />
                    <Button disabled={off || !text.trim()} onClick={() => onAct(c, "answer", text.trim())}>
                      <Check />{t.next.answer}
                    </Button>
                  </>
              )}
              <Button variant="outline" onClick={() => onOpen(c.id)}><ExternalLink />{M.open}</Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
