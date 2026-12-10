import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { t } from "@/copy"

/** Which view the app opens on. Kept in this window's storage: a convenience, not plan data. */
export function SettingsView({ views, start, onStart }: { views: string[]; start: string; onStart: (v: string) => void }) {
  return (
    <div className="gutter flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pt-3 pb-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-extrabold tracking-[-0.03em]">{t.settings}</h1>
        <p className="text-sm text-muted-foreground">{t.startHelp}</p>
      </div>
      <div role="radiogroup" aria-label={t.startView} className="grid max-w-3xl gap-2 sm:grid-cols-2">
        {views.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={start === v}
            onClick={() => onStart(v)}
            className={cn(
              "flex items-start gap-3 rounded-xl bg-card p-4 text-left ring-1 ring-foreground/10 transition-shadow outline-none hover:ring-foreground/25 focus-visible:ring-2 focus-visible:ring-ring",
              start === v && "ring-2 ring-primary hover:ring-primary",
            )}
          >
            <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ring-1 ring-foreground/25", start === v && "bg-primary text-primary-foreground ring-primary")}>
              {start === v && <Check className="size-3.5" aria-hidden />}
            </span>
            <span className="flex flex-col gap-1">
              <span className="font-semibold">{t.views[v]}</span>
              <span className="text-sm text-muted-foreground">{t.viewHelp[v]}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
