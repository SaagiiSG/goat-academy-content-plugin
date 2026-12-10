import { useEffect, useRef, useState } from "react"
import { Check, Plus, RotateCcw, Upload } from "lucide-react"
import { heroCards, left, nextPost, pace, stepsDone } from "../today.mjs"
import { weekDays, ymd } from "../weeks.mjs"
import { MAX_UPLOADS_PER_DAY } from "../../../scripts/lib/pace.mjs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { dayLabel, firstTime } from "@/components/Board"
import { lastNote } from "@/components/CardSheet"
import { Empty, fmt, live, planWeeks, short } from "@/components/Views"
import type { Post, ViewProps } from "@/components/types"
import { ANGLE, angleNo, cn, s } from "@/lib/utils"
import { t } from "@/copy"

// shortcut: the mockup's angle-balance panel is left to Сар/Стратеги, and the stepper uses ‹ › not lucide icons (6 KB budget).
const x = t.cToday
const MUTED = "text-sm text-muted-foreground"
const stamp = (v: string) => `${short(ymd(new Date(v)))} ${new Date(v).toTimeString().slice(0, 5)}`
const plat = (k: string) => t.platform[k] ?? "Meta"

export function TodayView({ plan, cards, results, state, pending, canAct, busy, onOpen, onAct, onMakeNext }: ViewProps) {
  const [now, setNow] = useState(() => new Date())
  const [i, setI] = useState(0)
  const [ans, setAns] = useState(["", ""]) // [card id, text]: the typed answer belongs to one card
  const pick = useRef<HTMLInputElement>(null)
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 6e4); return () => clearInterval(id) }, [])
  if (!plan) return <Empty text={t.noPlan} />

  const lv = live(cards)
  const list: Post[] = heroCards(lv)
  const k = Math.max(0, Math.min(i, list.length - 1))
  const c: Post | undefined = list[k]
  const failed = c?.status === "failed"
  const n = angleNo(plan, c?.angle)
  const dis = !canAct || (!!c && busy(c.id))
  const text = ans[0] === c?.id ? ans[1] : ""
  const nx = nextPost(lv, now)
  const lt = nx && left(nx.at, now)
  const done = nx ? stepsDone(nx.card.status) : 0
  const key = results.some((r) => r.views7 != null) ? "views7" : "views48"
  const rs = results.filter((r) => r[key] != null)
  const pc = pace(state, now)
  const days = weekDays(s(plan.start), planWeeks(plan).now)
  const hot = (c: Post) => c.status === "waiting" || c.status === "failed"
  const counts = ["posted", "scheduled", "approved", "waiting", "failed", "draft", "idea"].map((st) => [st, lv.filter((c) => c.status === st).length] as const).filter(([, m]) => m)

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="gutter grid gap-4 pb-4 lg:grid-cols-[1fr_22rem]">
        <Card className="gap-2 p-6 lg:row-span-2">
          <h2 className="flex items-center gap-2 pb-4 font-semibold">
            {!c ? x.none : failed ? t.failedWhy : c.status === "draft" ? t.status.draft : t.question}
            {list.length > 1 && (
              <span className="ml-auto flex items-center gap-2 font-normal text-muted-foreground">
                {k + 1} / {list.length}
                <Button variant="outline" size="icon-sm" aria-label={x.prev} disabled={!k} onClick={() => setI(k - 1)}>‹</Button>
                <Button variant="outline" size="icon-sm" aria-label={x.next} disabled={k === list.length - 1} onClick={() => setI(k + 1)}>›</Button>
              </span>
            )}
          </h2>
          {c ? (
            <>
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {dayLabel(c.date)} {firstTime(c)}
                <span className="rounded-md px-1.5 py-0.5 text-foreground" style={{ background: `color-mix(in oklab, ${ANGLE[n]} 25%, var(--card))` }}>{n || "–"} · {n ? s(c.angle) : t.otherAngle}</span>
                {pending.has(c.id) && <Badge variant="secondary" className="ring-1 ring-foreground/15">{t.queued}</Badge>}
              </p>
              <p className="line-clamp-3 text-[30px] leading-snug font-semibold [overflow-wrap:anywhere]">
                {(c.status === "waiting" ? s(c.waiting_on) : failed ? lastNote(c) || t.noReason : s(c.hook_a)) || t.noHook}
              </p>
              {c.status !== "draft" && (
                <button type="button" onClick={() => onOpen(c.id)} className={cn(MUTED, "line-clamp-3 text-left hover:text-foreground")}>Hook: “{s(c.hook_a) || t.noHook}”</button>
              )}
              {c.status === "waiting" ? (
                <>
                  <Textarea className="flex-1 text-base" value={text} onChange={(e) => setAns([c.id, e.target.value])} placeholder={t.answerPh} aria-label={t.question} disabled={dis} />
                  <div className="flex gap-2">
                    <Button variant="ghost" disabled={dis} onClick={() => pick.current?.click()}><Upload />{t.pick}</Button>
                    <input ref={pick} type="file" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) onAct(c, "footage", "", f) }} />
                    <Button size="lg" className="ml-auto" disabled={dis || !text.trim()} onClick={() => onAct(c, "answer", text.trim())}><Check />{t.answer}</Button>
                  </div>
                </>
              ) : (
                <Button size="lg" className="self-start" disabled={failed && dis} onClick={() => (failed ? onAct(c, "retry") : onOpen(c.id))}>
                  {failed ? <RotateCcw /> : <Check />}{failed ? t.retry : t.approve}
                </Button>
              )}
            </>
          ) : (
            <Button size="lg" className="self-start" disabled={!canAct} onClick={onMakeNext}><Plus />{t.makeNext}</Button>
          )}
        </Card>

        <Card className="gap-2 p-4">
          <h2 className="font-semibold">{x.nextPost}</h2>
          {nx && lt ? (
            <>
              <p className="text-[30px] font-semibold tabular-nums">{lt.d ? `${lt.d}${x.u[0]} ${lt.h}${x.u[1]}` : `${lt.h}${x.u[1]} ${lt.m}${x.u[2]}`}</p>
              <p className={MUTED}>{dayLabel(nx.card.date)} · {Object.entries(nx.card.times ?? {}).map(([e, v]) => `${s(v)} ${plat(e)}`).join(" · ")}</p>
              <button type="button" onClick={() => onOpen(nx.card.id)} className="line-clamp-3 text-left font-semibold hover:underline">“{s(nx.card.hook_a) || t.noHook}”</button>
              <p className={cn(MUTED, "mt-auto flex gap-4")}>
                {[t.status.draft, t.approve, t.status.scheduled].map((a, j) => <b key={a} className={j < done ? "text-foreground" : "font-normal"}>{j + 1} {a}</b>)}
              </p>
            </>
          ) : (
            <p className={MUTED}>{t.empty}</p>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="font-semibold">{t.views.stats}</h2>
          {rs.length ? (
            <p className="text-2xl font-semibold">{fmt(rs.reduce((a, r) => a + r[key], 0))} <span className={MUTED}>{t[key]}</span></p>
          ) : (
            <p className={MUTED}>{t.noResults}</p>
          )}
        </Card>

        <Card className="gap-3 p-4 lg:col-span-2">
          <h2 className="flex items-baseline gap-2 font-semibold">
            {x.month}
            <span className="ml-auto text-2xl tabular-nums">{lv.filter((c) => c.status === "posted").length}<span className={MUTED}> / {lv.length} {t.posted}</span></span>
          </h2>
          <div className="flex gap-1" aria-hidden>
            {lv.map((c) => <span key={c.id} className={cn("h-2 flex-1 rounded-full", hot(c) ? "bg-primary" : ["posted", "scheduled", "approved"].includes(c.status) ? "bg-foreground/70" : "bg-muted-foreground/30")} />)}
          </div>
          <p className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
            {counts.map(([st, m]) => <span key={st}>{t.status[st]} <b className="text-foreground tabular-nums">{m}</b></span>)}
          </p>
          <div className="grid grid-cols-7 gap-2">
            {days.map((d) => (
              <div key={d} className={cn("flex min-h-16 flex-col gap-1.5 rounded-lg p-2 ring-1 ring-foreground/10", d === ymd(now) && "ring-2 ring-primary")}>
                <span className="text-xs text-muted-foreground tabular-nums">{dayLabel(d)}</span>
                <span className="flex flex-wrap gap-1">
                  {lv.filter((c) => c.date === d).map((c) => {
                    const a = angleNo(plan, c.angle)
                    return (
                      <button key={c.id} type="button" title={s(c.hook_a)} onClick={() => onOpen(c.id)} className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold" style={{ background: `color-mix(in oklab, ${ANGLE[a]} 30%, var(--card))` }}>
                        {a ? `${t.angle} ${a}` : "–"}
                        {hot(c) && <span className="size-1.5 rounded-full bg-primary" />}
                      </button>
                    )
                  })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <footer className="gutter mt-auto flex h-9 shrink-0 items-center gap-5 overflow-x-auto border-t text-xs whitespace-nowrap text-muted-foreground">
        <span>Upload {pc.used}/{MAX_UPLOADS_PER_DAY}</span>
        <span className={cn(!pc.ok && "text-primary")}>
          {pc.ok ? x.noCool : pc.reason.replace(/\d{4}-[\d-]+T[^ )]+/, stamp)}
        </span>
        <span className="ml-auto">{pc.read.map(([p, v]) => `${plat(p)} ${x.read} ${stamp(v)} ${x.until}`).join(" · ")}</span>
      </footer>
    </div>
  )
}
