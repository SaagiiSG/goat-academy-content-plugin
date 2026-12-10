import { useState } from "react"
import { GalleryHorizontal, Video } from "lucide-react"
import { evidence, groups } from "../strategy.mjs"
import type { Post, ViewProps } from "@/components/types"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Empty, live, MISSIONS, short } from "@/components/Views"
import { ANGLE, angleNo, s } from "@/lib/utils"
import { t } from "@/copy"

// Size budget: only utility classes the app already ships; one-off values go in style.
const w = t.cStrategy
const mix = (n: number, p = 60) => `color-mix(in oklab, ${ANGLE[n]} ${p}%, var(--card))`
const hint = "text-xs text-muted-foreground "
const col = "flex min-h-0 flex-col gap-2 "
const dot = (c: Post) =>
  (c.status === "waiting" || c.status === "failed") && <span role="img" aria-label={t.status[c.status]} className="size-1.5 shrink-0 rounded-full bg-primary" />
const Media = ({ c }: { c: Post }) => {
  const I = c.media === "carousel" ? GalleryHorizontal : Video
  return <I className="size-3.5 shrink-0" aria-label={t.media[s(c.media)]} />
}
const Head = ({ n, r }: { n: number; r?: string }) => (
  <p className={hint + "flex gap-2 whitespace-nowrap"}>
    <b className="text-foreground">{n + 1}</b>
    {w.cols[n]}
    <span className="ml-auto">{r}</span>
  </p>
)

/** The earliest waiting card's question. Keyed by card, so typed text survives a failed send and clears on the next question. */
function Ask({ c, n, p }: { c: Post; n: number; p: ViewProps }) {
  const [v, setV] = useState("")
  const off = !p.canAct || p.busy(c.id)
  return (
    <Card size="sm" className="mt-auto shrink-0 gap-1.5 px-2.5 text-xs ring-primary">
      <b className="text-primary">{w.ask}</b>
      <span className="text-muted-foreground">{w.askOf(n, short(s(c.date)))}{p.pending.has(c.id) && " · " + t.queued}</span>
      <p className="line-clamp-3">{s(c.waiting_on) || t.question}</p>
      <Textarea value={v} onChange={(e) => setV(e.target.value)} placeholder={t.answerPh} disabled={off} className="min-h-0" />
      <Button size="sm" variant="secondary" disabled={off || !v.trim()} onClick={() => p.onAct(c, "answer", v.trim())}>{t.next.answer}</Button>
    </Card>
  )
}

export function StrategyView(p: ViewProps) {
  const { plan, onOpen } = p
  if (!plan) return <Empty text={t.noPlan} />
  const all = live(p.cards) // App hands cards sorted by date
  const an = (c: Post) => angleNo(plan, c.angle)
  const [goal, ...link] = s(plan.goal).split(";")
  const av = groups(all, (c: Post) => c.avatar)
  const asks = all.filter((c) => c.status === "waiting")
  const next = all.filter((c) => c.status !== "posted").slice(0, 6)
  const count = (m: string) => all.filter((c) => c.mission === m).length

  return (
    // Beside the chat panel the five columns don't fit (~730 px): scroll sideways, as Самбар does.
    <div className="gutter grid min-h-0 flex-1 gap-4 overflow-x-auto pt-3 pb-4" style={{ gridTemplateColumns: "156px 100px minmax(240px,1fr) 214px 184px" }}>
      <div className={col + "overflow-y-auto"}>
        <Head n={0} r={`${short(s(plan.start))} – ${short(s(plan.end))}`} />
        <p className="text-2xl leading-snug font-bold [overflow-wrap:anywhere]">{goal || t.noGoal}</p>
        <p className={hint}>{link.join(";")}</p>
        <Head n={1} />
        <Card size="sm" className="shrink-0 px-3 font-medium">{s(plan.avatar)}</Card>
        <p className={hint}>{w.sub(av.length)}</p>
        {av.map(([k, cs]) => (
          <p key={k} className="flex justify-between gap-2 text-xs">{k}<b>{cs.length}</b></p>
        ))}
        {asks[0] && <Ask key={asks[0].id} c={asks[0]} n={asks.length} p={p} />}
      </div>

      <div className={col}>
        <Head n={2} />
        {groups(all, (c: Post) => c.desire).map(([k, cs]) => (
          <Card key={k} size="sm" className="shrink-0 gap-1 px-2.5 text-xs [overflow-wrap:anywhere]">
            <b className="text-lg">{cs.length} {t.posts}</b>
            {k}
          </Card>
        ))}
      </div>

      <div className={col}>
        <Head n={3} r={w.hook} />
        {!all.length && <p className={hint}>{t.noStats}</p>}
        {groups(all, an).map(([k, cs]) => (
          <section key={k} className="flex min-h-0 flex-col gap-1 rounded-xl p-1" style={{ background: mix(+k) }}>
            <h3 className="flex gap-2 px-1.5 py-1 font-bold">
              <span className="truncate">{+k ? `${k} ${s(plan.angles[+k - 1])}` : t.otherAngle}</span>
              <span className="ml-auto text-xs">{cs.length} {t.posts}</span>
            </h3>
            <div className="flex min-h-0 flex-col gap-1 overflow-y-auto">
              {cs.map((c: Post) => (
                <button key={c.id} onClick={() => onOpen(c.id)} className="flex shrink-0 items-center gap-2 rounded-md bg-background px-2 py-0.5 text-left text-xs hover:bg-muted">
                  <Media c={c} />
                  <span className="line-clamp-3 flex-1">{s(c.hook_a) || t.noHook}</span>
                  {dot(c)}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className={col}>
        <Head n={4} r={w.proof} />
        <div className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {groups(all, (c: Post) => c.format?.name).map(([k, cs]) => {
            const ev = evidence(cs[0].format?.evidence)
            return (
              <div key={k} className={"flex shrink-0 flex-col gap-1 rounded-lg p-2.5 text-xs " + (ev ? "bg-card ring-1 ring-foreground/10" : "border border-dashed")}>
                <b>
                  {k}{" "}
                  <span className="inline-flex flex-wrap gap-0.5">
                    {[...cs].sort((a: Post, b: Post) => an(a) - an(b)).map((c: Post) => (
                      <span key={c.id} className="rounded-md px-1" style={{ background: mix(an(c)) }}>{an(c) || ""}</span>
                    ))}
                  </span>
                </b>
                {ev || <span className="text-muted-foreground">{w.noProof}</span>}
              </div>
            )
          })}
        </div>
      </div>

      <div className={col}>
        <Head n={5} r={w.vsPlan} />
        {MISSIONS.map((m, i) => (
          <p key={m} className="flex items-center gap-2 text-xs">
            <span className="py-1 text-center" style={{ width: 120, background: mix(0, 40 - i * 6), clipPath: `polygon(${i * 7}px 0,${120 - i * 7}px 0,${113 - i * 7}px 100%,${i * 7 + 7}px 100%)` }}>{m}</span>
            <b>{count(m)}</b>
            {plan.mix?.[m] != null && "/ " + s(plan.mix[m])}
          </p>
        ))}
        {next[0] && (
          <div className="mt-auto">
            <p className={hint + "flex pb-1"}>{w.feed}<span className="ml-auto">{w.next}</span></p>
            <div className="grid gap-0.5 overflow-hidden rounded-4xl bg-card px-1.5 pt-4 pb-3 ring-1 ring-foreground/10" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
              {[...next].reverse().map((c) => ( // Instagram puts the newest first
                <button key={c.id} onClick={() => onOpen(c.id)} className="flex flex-col overflow-hidden p-1 text-left font-bold" style={{ background: mix(an(c)), fontSize: 8, lineHeight: 1.2, aspectRatio: "3/4" }}>
                  <span className="flex justify-between">{an(c) || ""}{dot(c)}<Media c={c} /></span>
                  <span className="line-clamp-3 [overflow-wrap:anywhere]" style={{ WebkitLineClamp: 5 }}>{s(c.hook_a)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
