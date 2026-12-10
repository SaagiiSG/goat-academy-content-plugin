import { Plus, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { t } from "@/copy"

/** The view switcher, plus the actions every view shares. */
export function TopStrip({ views, view, onView, waiting, skipped, showSkipped, onToggleSkipped, onMakeNext, busy, canAct }: {
  views: string[]
  view: string
  onView: (v: string) => void
  waiting: number
  skipped: number
  showSkipped: boolean
  onToggleSkipped: () => void
  onMakeNext: () => void
  busy: boolean
  canAct: boolean
}) {
  return (
    <section className="gutter flex flex-wrap items-center justify-between gap-2 pb-3">
      {/* shortcut: Buttons, not shadcn Tabs: Tabs added ~30 KB and broke the 150 KB budget. */}
      <nav aria-label={t.app} className="flex flex-wrap gap-1 rounded-xl bg-card p-1 ring-1 ring-foreground/10">
        {views.map((v) => (
          <Button
            key={v}
            size="sm"
            variant="ghost"
            aria-pressed={view === v}
            onClick={() => onView(v)}
            className="h-8 px-3 text-muted-foreground aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-foreground"
          >
            {t.views[v]}
            {v === "today" && waiting > 0 && (
              <span className="rounded-md bg-primary px-1.5 text-xs leading-5 font-semibold text-primary-foreground tabular-nums">{waiting}</span>
            )}
          </Button>
        ))}
      </nav>
      <div className="flex flex-wrap items-center gap-2">
        {view === "board" && skipped > 0 && (
          <Button variant="ghost" aria-pressed={showSkipped} onClick={onToggleSkipped} className="aria-pressed:bg-muted">
            {t.status.skipped} · {skipped}
          </Button>
        )}
        <Button onClick={onMakeNext} disabled={!canAct || busy}>
          {busy ? <Spinner aria-label={t.busy} /> : <Plus />}
          {t.makeNext}
        </Button>
        <Button variant="ghost" size="icon" aria-label={t.settings} aria-pressed={view === "settings"} onClick={() => onView("settings")} className="aria-pressed:bg-accent">
          <Settings />
        </Button>
      </div>
    </section>
  )
}
