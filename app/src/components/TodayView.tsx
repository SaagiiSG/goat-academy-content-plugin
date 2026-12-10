import { useEffect, useState } from "react"
import { Check, Film, Pencil, Plus, RotateCcw, Upload } from "lucide-react"
import { left, nextPost, nextStep, pace, stepsDone } from "../today.mjs"
import { readPreview, slidePaths } from "../data.mjs"
import { weekDays, ymd } from "../weeks.mjs"
import { MAX_UPLOADS_PER_DAY } from "../../../scripts/lib/pace.mjs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { dayLabel, firstTime } from "@/components/Board"
import { lastNote } from "@/components/CardSheet"
import type { Step } from "@/components/ChatPanel"
import { Empty, fmt, live, planWeeks, short } from "@/components/Views"
import type { Post, ViewProps } from "@/components/types"
import { ANGLE, angleNo, cn, s } from "@/lib/utils"
import { t } from "@/copy"

// shortcut: the mockup's angle-balance panel is left to Сар/Стратеги (6 KB budget).
const x = t.cToday
const MUTED = "text-sm text-muted-foreground"
const stamp = (v: string) => `${short(ymd(new Date(v)))} ${new Date(v).toTimeString().slice(0, 5)}`
const plat = (k: string) => t.platform[k] ?? "Meta"
const ACT = { draft: [t.next.approve, Check], upload: [t.next.upload, Upload], failed: [t.next.retry, RotateCcw], waiting: [t.next.answer, Check], make: [t.next.make, Plus], done: [t.next.tomorrow, Plus] } as Record<string, [string, typeof Check]>

export function TodayView({ plan, cards, results, state, pending, canAct, busy, onOpen, onAct, desktop, chat }: ViewProps) {
  const [now, setNow] = useState(() => new Date())
  const [thumb, setThumb] = useState(["", ""]) // [card id, first slide]: a draft's preview
  const st: Step = nextStep(cards, { progress: chat.progress, running: chat.running, state, now })
  const { kind, card: c, progress: p, locked, send, code } = st
  const draft = kind === "draft" ? c!.id : ""
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 6e4); return () => clearInterval(id) }, [])
  useEffect(() => {
    if (!desktop || !draft) return
    let on = true
    slidePaths(desktop, draft).then((l: string[]) => l[0] && readPreview(desktop, l[0])).then((src: string) => on && src && setThumb([draft, src]), () => {})
    return () => { on = false }
  }, [desktop, draft, c?.history?.length])
  if (!plan) return <Empty text={t.noPlan} />

  const lv = live(cards)
  const n = angleNo(plan, c?.angle)
  const nx = nextPost(lv, now)
  const lt = nx && left(nx.at, now)
  const until = lt && (lt.d ? `${lt.d}${x.u[0]} ${lt.h}${x.u[1]}` : `${lt.h}${x.u[1]} ${lt.m}${x.u[2]}`)
  const done = nx ? stepsDone(nx.card.status) : 0
  const key = results.some((r) => r.views7 != null) ? "views7" : "views48"
  const rs = results.filter((r) => r[key] != null)
  const pc = pace(state, now)
  const days = weekDays(s(plan.start), planWeeks(plan).now)
  const hot = (c: Post) => c.status === "waiting" || c.status === "failed"
  const counts = ["posted", "scheduled", "approved", "waiting", "failed", "draft", "idea"].map((st) => [st, lv.filter((c) => c.status === st).length] as const).filter(([, m]) => m)
  const making = kind === "working" ? s(c?.date) || ymd(now) : "" // the week cell of the post being made
  const head = { working: t.next.working, draft: t.status.draft, upload: t.status.approved, failed: t.failedWhy, waiting: t.question, done: x.nextPost }[kind]
    ?? (c?.date === ymd(now) ? t.next.notMadeToday : short(s(c?.date)) + t.next.notMadeOn)
  const big = kind === "done" ? until || x.none : c ? s(c.hook_a) || t.noHook : "" // done: the countdown, as in «Дараагийн пост»
  const m = kind === "done" ? null : c // the meta line belongs to the hook, not the countdown
  const go = kind === "draft" ? () => onAct(c!, "approve")
    : kind === "waiting" ? () => chat.focusQuestion(c!.id)
    : send ? () => chat.send(send)
    : code ? () => chat.openCode(code)
    : null
  const [label, Icon] = ACT[kind] ?? []

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="gutter grid gap-4 pb-4 lg:grid-cols-[1fr_22rem]">
        <Card className="flex-row gap-5 p-6 lg:col-span-2">
          <div className="flex min-w-0 flex-1 flex-col gap-2 [overflow-wrap:anywhere]">
            <h2 className={cn(MUTED, "font-semibold")}>{head}</h2>
            {big && <p className="line-clamp-3 text-[30px] leading-snug font-semibold">{big}</p>}
            {m && (
              <p className={cn(MUTED, "flex flex-wrap items-center gap-2")}>
                {[dayLabel(m.date), firstTime(m), t.media[s(m.media)] ?? s(m.media)].filter(Boolean).join(" · ")}
                <span className="rounded-md px-1.5 py-0.5 text-xs text-foreground" style={{ background: `color-mix(in oklab, ${ANGLE[n]} 25%, var(--card))` }}>{n || "–"} · {n ? s(m.angle) : t.otherAngle}</span>
                {pending.has(m.id) && <Badge variant="secondary" className="ring-1 ring-foreground/15">{t.queued}</Badge>}
              </p>
            )}
            {kind === "working" && (
              <>
                <div className="flex items-center gap-3 pt-3 text-sm font-semibold">
                  <div role="progressbar" aria-label={t.next.working} aria-valuemax={p?.total} aria-valuenow={p?.n} className="h-1.5 flex-1 rounded-full bg-muted-foreground/30">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(1, p ? p.n / p.total || 0 : 0) * 100}%` }} />
                  </div>
                  {p ? `${s(p.label)} ${p.n} / ${p.total}` : chat.activity}
                </div>
                <p className="text-xs text-muted-foreground">{locked ? t.chat.locked : t.next.workingNote}</p>
              </>
            )}
            {kind === "failed" && <p>{lastNote(c!) || t.noReason}</p>}
            {kind === "waiting" && <p className="border-l-3 border-angle-3 pl-2 font-semibold">{s(c!.waiting_on)}</p>}
            {go && Icon && (
              <div className="flex gap-2 pt-3">
                <Button size="lg" disabled={!canAct || (!!draft && busy(draft))} onClick={go}><Icon />{label}</Button>
                {draft && <Button size="lg" variant="outline" disabled={!canAct} onClick={() => chat.prefill(`${draft}-ийг засъя: `)}><Pencil />{t.next.edit}</Button>}
              </div>
            )}
          </div>
          {draft && (
            <button type="button" aria-label={t.next.view} onClick={() => onOpen(draft)} className="flex aspect-[4/5] h-36 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-background ring-1 ring-foreground/10">
              {thumb[0] === draft ? <img src={thumb[1]} alt="" className="h-full" /> : /^video/.test(s(c!.media)) && <Film className="size-8 text-muted-foreground" />}
            </button>
          )}
        </Card>

        <Card className="gap-2 p-4">
          <h2 className="font-semibold">{x.nextPost}</h2>
          {nx && until ? (
            <>
              <p className="text-[30px] font-semibold tabular-nums">{until}</p>
              <p className={MUTED}>{dayLabel(nx.card.date)} · {Object.entries(nx.card.times ?? {}).map(([e, v]) => `${s(v)} ${plat(e)}`).join(" · ")}</p>
              <button type="button" onClick={() => onOpen(nx.card.id)} className="line-clamp-3 text-left font-semibold hover:underline">“{s(nx.card.hook_a) || t.noHook}”</button>
              <p className={cn(MUTED, "mt-auto flex gap-4")}>
                {[t.status.draft, t.next.approve, t.status.scheduled].map((a, j) => <b key={a} className={j < done ? "text-foreground" : "font-normal"}>{j + 1} {a}</b>)}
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
                {d === making && <span className="text-xs font-semibold">{t.next.making}</span>}
                {lv.some((c) => c.date === d && c.status === "waiting") && <span className="text-xs font-semibold text-angle-3">{t.next.question}</span>}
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
