import { Bot, Camera, GalleryHorizontal, Music2, ThumbsUp, Video } from "lucide-react"
import { COLUMNS } from "../../../scripts/lib/card-core.mjs"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { s } from "@/lib/utils"
import { t } from "@/copy"

type Post = Record<string, any>

const PLATFORM_ICON: Record<string, typeof Camera> = { instagram: Camera, facebook: ThumbsUp, tiktok: Music2 }
const MEDIA_ICON: Record<string, typeof Camera> = { carousel: GalleryHorizontal, "video-member": Video, "video-ai": Bot }
const COL_W = 168 // six columns fit the 1100 px window
const GAP = 12

/** "Лхагва · 12.10" from "2026-12-10". */
export function dayLabel(date: unknown) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s(date))
  if (!m) return ""
  return `${t.days[new Date(+m[1], +m[2] - 1, +m[3]).getDay()]} · ${m[2]}.${m[3]}`
}

/** Earliest publish time of the card's events. */
export const firstTime = (c: Post) =>
  Object.values(c.times ?? {}).filter((x): x is string => typeof x === "string").sort()[0] ?? ""

export function PostMeta({ c }: { c: Post }) {
  const Media = MEDIA_ICON[s(c.media)]
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        {(Array.isArray(c.platforms) ? c.platforms : []).map((p: unknown) => {
          const Icon = PLATFORM_ICON[s(p)]
          const name = t.platform[s(p)] ?? s(p)
          return Icon ? <Icon key={s(p)} className="size-3.5" aria-label={name}><title>{name}</title></Icon> : <span key={s(p)}>{name}</span>
        })}
      </span>
      {c.media != null && (
        <span className="flex items-center gap-1">
          {Media && <Media className="size-3.5" aria-hidden />}
          {t.media[s(c.media)] ?? s(c.media)}
        </span>
      )}
    </div>
  )
}

function PostCard({ c, queued, onOpen }: { c: Post; queued: boolean; onOpen: (id: string) => void }) {
  const open = () => onOpen(c.id)
  return (
    <Card
      size="sm"
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open())}
      className="shrink-0 cursor-pointer gap-2 px-3 transition-shadow outline-none hover:ring-foreground/25 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
        <span>{dayLabel(c.date)}</span>
        <span>{firstTime(c)}</span>
      </div>
      <p className="line-clamp-3 text-sm leading-snug font-medium [overflow-wrap:anywhere]">{s(c.hook_a) || t.noHook}</p>
      <PostMeta c={c} />
      {(queued || c.status === "failed") && (
        <div className="flex flex-wrap gap-1">
          {c.status === "failed" && <Badge variant="destructive">{t.status.failed}</Badge>}
          {queued && <Badge variant="secondary" className="ring-1 ring-foreground/15">{t.queued}</Badge>}
        </div>
      )}
    </Card>
  )
}

export function Board({ cards, pending, showSkipped, onOpen }: {
  cards: Post[]
  pending: Set<string>
  showSkipped: boolean
  onOpen: (id: string) => void
}) {
  const cols = showSkipped ? [...COLUMNS, { key: "skipped", label: t.status.skipped, statuses: ["skipped"] }] : COLUMNS
  return (
    <div className="gutter min-h-0 flex-1 overflow-x-auto pt-3 pb-4">
      <div
        className="grid h-full gap-3"
        style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(${COL_W}px, 1fr))`, minWidth: cols.length * COL_W + (cols.length - 1) * GAP }}
      >
        {cols.map((col) => {
          const list = cards.filter((c) => col.statuses.includes(c.status))
          const hot = col.key === "waiting" && list.length > 0
          return (
            <section key={col.key} aria-label={col.label} className="flex min-h-0 flex-col gap-2">
              <h2 className="flex items-center gap-1.5 border-b pb-2 text-xs font-semibold">
                {hot && <span className="size-1.5 rounded-full bg-primary" aria-hidden />}
                {col.label}
                <span className="font-normal text-muted-foreground tabular-nums">{list.length}</span>
              </h2>
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-0.5">
                {list.length ? (
                  list.map((c) => <PostCard key={c.id} c={c} queued={pending.has(c.id)} onOpen={onOpen} />)
                ) : (
                  <p className="text-xs text-muted-foreground">{t.empty}</p>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
