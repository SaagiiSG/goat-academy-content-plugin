import { useEffect, useRef, useState, type ReactNode } from "react"
import { Check, ExternalLink, Pencil, Play, RotateCcw, SkipForward, Undo2, Upload, XIcon } from "lucide-react"
import { HOME, readPreview } from "../data.mjs"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { cn, s } from "@/lib/utils"
import { t } from "@/copy"
import { PostMeta, dayLabel, firstTime } from "./Board"

type Post = Record<string, any>
export type Action = "approve" | "change" | "skip" | "answer" | "footage" | "retry" | "restore"
type Files = { script?: string; caption?: string; slides: string[]; video?: { path: string; src?: string } }

const VIDEO_INLINE = 20 * 1024 * 1024
const histParts = (h: unknown) => s(h).split(" · ")
/** The note of the newest history line that has one: why a failed card failed. */
export const lastNote = (c: Post) =>
  (Array.isArray(c.history) ? c.history : []).map(histParts).filter((p: string[]) => p.length > 3).pop()?.slice(3).join(" · ") ?? ""
/** "draft → approved" said with the board's Mongolian names. */
const histText = (h: unknown) => s(h).replace(/\b([a-z]+) → ([a-z]+)\b/, (m, a, b) => `${t.status[a] ?? a} → ${t.status[b] ?? b}`)
const httpsLinks = (ex: unknown) =>
  (Array.isArray(ex) ? ex : []).map((e) => s(typeof e === "object" && e ? (e as any).url : e)).filter((u) => u.startsWith("https://"))
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "") } catch { return u } }

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}

const Text = ({ children }: { children: string }) => (
  <div className="rounded-lg border bg-background p-3 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{children}</div>
)

function useFiles(desktop: any, c: Post | null) {
  const [files, setFiles] = useState<Files>({ slides: [] })
  const id = c?.id
  const rev = Array.isArray(c?.history) ? c.history.length : 0
  useEffect(() => {
    if (!desktop || !id) return
    let live = true
    const dir = `${HOME}/posts/${id}`
    const read = (p: string) => desktop.fs.readFile(p, "utf8").catch(() => undefined)
    ;(async () => {
      const [script, caption] = await Promise.all([read(`${dir}/script.md`), read(`${dir}/caption.md`)])
      const names = ((await desktop.fs.readdir(`${dir}/slides`).catch(() => [])) as any[])
        .filter((e) => e.isFile && /\.(png|jpe?g|webp)$/i.test(e.name)).map((e) => e.name).sort()
      const slides = (await Promise.all(names.map((n) => readPreview(desktop, `${dir}/slides/${n}`).catch(() => "")))).filter(Boolean)
      const path = `${dir}/video.mp4`
      const st = await desktop.fs.stat(path).catch(() => null)
      const video = st ? { path, src: st.size <= VIDEO_INLINE ? `data:video/mp4;base64,${await desktop.fs.readFile(path, "base64")}` : undefined } : undefined
      if (live) setFiles({ script, caption, slides, video })
    })().catch(() => {})
    return () => { live = false }
  }, [desktop, id, rev])
  return files
}

function WaitingPanel({ c, canAct, busy, onAction }: { c: Post; canAct: boolean; busy: boolean; onAction: (a: Action, text?: string, files?: File[]) => void }) {
  const [answer, setAnswer] = useState("")
  const [over, setOver] = useState(false)
  const pick = useRef<HTMLInputElement>(null)
  const drop = (list: FileList | null) => !busy && list?.length && onAction("footage", "", [...list])
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-accent p-3">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold">{t.question}</p>
        <p className="text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{s(c.waiting_on)}</p>
      </div>
      {canAct && (
        <>
          <Textarea id="answer" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={t.answerPh} disabled={busy} className="bg-card dark:bg-card" />
          <Button className="self-start" disabled={busy || !answer.trim()} onClick={() => onAction("answer", answer.trim())}>
            {busy ? <Spinner aria-label={t.busy} /> : <Check />}
            {t.answer}
          </Button>
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); drop(e.dataTransfer.files) }}
            className={cn("flex flex-col items-center gap-2 rounded-lg border border-dashed border-foreground/25 bg-card p-4 text-center text-sm text-muted-foreground", over && "border-primary bg-background")}
          >
            <Upload className="size-5" aria-hidden />
            {t.drop}
            <Button variant="outline" size="sm" disabled={busy} onClick={() => pick.current?.click()}>{t.pick}</Button>
            <input ref={pick} id="footage" type="file" multiple accept="video/*,image/*" hidden onChange={(e) => { drop(e.target.files); e.target.value = "" }} />
          </div>
        </>
      )}
    </div>
  )
}

function Footer({ c, busy, onAction }: { c: Post; busy: boolean; onAction: (a: Action, text?: string) => void }) {
  const [note, setNote] = useState("")
  const spin = busy && <Spinner aria-label={t.busy} className="text-muted-foreground" />
  if (c.status === "draft")
    return (
      <footer className="flex flex-col gap-2 border-t p-4">
        <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.notePh} disabled={busy} />
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={busy} onClick={() => onAction("approve", note.trim())}><Check />{t.approve}</Button>
          <Button variant="outline" disabled={busy || !note.trim()} onClick={() => onAction("change", note.trim())}><Pencil />{t.change}</Button>
          <Button variant="ghost" disabled={busy} onClick={() => onAction("skip", note.trim())}><SkipForward />{t.skip}</Button>
          {spin}
        </div>
      </footer>
    )
  const one = { idea: ["skip", t.skip, SkipForward], failed: ["retry", t.retry, RotateCcw], skipped: ["restore", t.restore, Undo2] }[c.status as string] as
    | [Action, string, typeof Check]
    | undefined
  if (!one) return null
  const [a, label, Icon] = one
  return (
    <footer className="flex items-center gap-2 border-t p-4">
      <Button variant={a === "skip" ? "outline" : "default"} disabled={busy} onClick={() => onAction(a)}><Icon />{label}</Button>
      {spin}
    </footer>
  )
}

function Body({ c, desktop, busy, queued, onClose, onAction }: { c: Post; desktop: any; busy: boolean; queued: boolean; onClose: () => void; onAction: (a: Action, text?: string, files?: File[]) => void }) {
  const files = useFiles(desktop, c)
  const links = httpsLinks(c.format?.examples)
  const facts = [[t.avatar, c.avatar], [t.desire, c.desire], [t.angle, c.angle]].filter(([, v]) => s(v))
  const history = Array.isArray(c.history) ? [...c.history].reverse() : []
  const play = () => desktop.shell.openPath(files.video!.path).catch(() => {})
  return (
    <>
      <Button variant="ghost" size="icon-sm" className="absolute top-3 right-3" aria-label={t.close} onClick={onClose}>
        <XIcon />
      </Button>
      <header className="flex flex-col gap-2 border-b p-4 pr-12">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
          <Badge variant={c.status === "failed" ? "destructive" : "outline"}>{t.status[c.status] ?? s(c.status)}</Badge>
          {queued && <Badge variant="secondary" className="ring-1 ring-foreground/15">{t.queued}</Badge>}
          <span>{[dayLabel(c.date), firstTime(c)].filter(Boolean).join(" · ")}</span>
        </div>
        <h2 id="sheet-title" className="text-lg leading-snug font-bold tracking-[-0.02em] text-balance [overflow-wrap:anywhere]">{s(c.hook_a) || t.noHook}</h2>
        {s(c.hook_b) && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{t.hookB}: {s(c.hook_b)}</p>}
        <PostMeta c={c} />
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
        {c.status === "waiting" && <WaitingPanel c={c} canAct={!!desktop} busy={busy} onAction={onAction} />}
        {c.status === "failed" && (
          <Alert variant="destructive">
            <AlertTitle>{t.failedWhy}</AlertTitle>
            <AlertDescription className="[overflow-wrap:anywhere]">{lastNote(c) || t.noReason}</AlertDescription>
          </Alert>
        )}
        {(s(c.format?.name) || links.length > 0) && (
          <Section title={t.format}>
            <p className="text-sm font-medium [overflow-wrap:anywhere]">{s(c.format?.name)}</p>
            {links.map((u) => (
              <a key={u} href={u} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1.5 text-sm text-foreground underline underline-offset-3 hover:text-primary">
                <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{host(u)}</span>
              </a>
            ))}
          </Section>
        )}
        {facts.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="min-w-0 [overflow-wrap:anywhere]">{s(v)}</dd>
              </div>
            ))}
          </dl>
        )}
        {files.slides.length > 0 && (
          <Section title={t.slides}>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {files.slides.map((src, i) => <img key={i} src={src} alt={`${t.slides} ${i + 1}`} className="h-56 w-auto max-w-none rounded-md border" />)}
            </div>
          </Section>
        )}
        {files.video && (
          <Section title={t.video}>
            {files.video.src ? (
              <video controls src={files.video.src} className="max-h-96 max-w-full self-start rounded-lg bg-black" />
            ) : (
              <Button variant="outline" className="self-start" onClick={play}><Play />{t.play}</Button>
            )}
          </Section>
        )}
        {files.script && <Section title={t.script}><Text>{files.script}</Text></Section>}
        {files.caption && <Section title={t.caption}><Text>{files.caption}</Text></Section>}
        {history.length > 0 && (
          <Section title={t.history}>
            <ol className="flex flex-col gap-1 text-xs text-muted-foreground tabular-nums">
              {history.map((h, i) => <li key={i} className="[overflow-wrap:anywhere]">{histText(h)}</li>)}
            </ol>
          </Section>
        )}
      </div>
      {desktop && <Footer c={c} busy={busy} onAction={onAction} />}
    </>
  )
}

// shortcut: a native <dialog> instead of the shadcn Sheet; base-ui Dialog cost ~45 KB of the 150 KB budget (brief Step 3 drop order).
export function CardSheet({ card, desktop, busy, queued, onClose, onAction }: {
  card: Post | null
  desktop: any
  busy: boolean
  queued: boolean
  onClose: () => void
  onAction: (a: Action, text?: string, files?: File[]) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (card && !d?.open) d?.showModal()
    if (!card && d?.open) d.close()
  }, [card])
  return (
    <dialog
      ref={ref}
      aria-labelledby="sheet-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="fixed inset-y-0 right-0 m-0 ml-auto h-full max-h-full w-full max-w-lg flex-col border-0 border-l bg-popover p-0 text-sm text-popover-foreground shadow-lg transition-[translate,opacity] duration-200 backdrop:bg-black/20 open:flex motion-reduce:transition-none starting:open:translate-x-10 starting:open:opacity-0"
    >
      {card && <Body key={card.id} c={card} desktop={desktop} busy={busy} queued={queued} onClose={onClose} onAction={onAction} />}
    </dialog>
  )
}
