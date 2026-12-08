import { Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn, s } from "@/lib/utils"
import { t } from "@/copy"

export function TopStrip({ plan, waiting, skipped, showSkipped, onToggleSkipped, onMakeNext, busy, canAct }: {
  plan: Record<string, any> | null
  waiting: number
  skipped: number
  showSkipped: boolean
  onToggleSkipped: () => void
  onMakeNext: () => void
  busy: boolean
  canAct: boolean
}) {
  const avatar = s(plan?.avatar)
  const angles = (Array.isArray(plan?.angles) ? plan.angles : []).map(s).filter(Boolean).slice(0, 3)
  return (
    <section className="gutter flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b pb-4">
      <div className="flex min-w-0 flex-1 basis-80 flex-col gap-2">
        <p className="text-xs font-medium text-muted-foreground">{t.goal}</p>
        <h1 className="max-w-3xl text-2xl leading-tight font-extrabold tracking-[-0.035em] text-balance [overflow-wrap:anywhere]">
          {s(plan?.goal) || t.noGoal}
        </h1>
        <dl className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
          {avatar && (
            <div className="flex min-w-0 gap-1.5">
              <dt className="text-muted-foreground">{t.avatar}</dt>
              <dd className="min-w-0 [overflow-wrap:anywhere]">{avatar}</dd>
            </div>
          )}
          {angles.length > 0 && (
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <dt className="text-muted-foreground">{t.angle}</dt>
              {angles.map((a: string, i: number) => (
                <dd key={i} className="min-w-0">
                  <Badge variant="outline" className="h-auto max-w-full py-0.5 whitespace-normal">{a}</Badge>
                </dd>
              ))}
            </div>
          )}
        </dl>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant="outline"
          className={cn("h-8 gap-2 rounded-lg px-3 text-sm tabular-nums", waiting > 0 ? "border-primary/50 bg-accent font-semibold" : "text-muted-foreground")}
        >
          {waiting > 0 && <span className="size-2 rounded-full bg-primary" aria-hidden />}
          {t.waitingYou} · {waiting}
        </Badge>
        {skipped > 0 && (
          <Button variant="ghost" aria-pressed={showSkipped} onClick={onToggleSkipped} className="aria-pressed:bg-muted">
            {t.status.skipped} · {skipped}
          </Button>
        )}
        <Button onClick={onMakeNext} disabled={!canAct || busy}>
          {busy ? <Spinner aria-label={t.busy} /> : <Plus />}
          {t.makeNext}
        </Button>
      </div>
    </section>
  )
}
