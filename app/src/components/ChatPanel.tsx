import { Fragment, useEffect, useImperativeHandle, useRef, useState, type RefObject } from "react"
import { ArrowUp, Check, Paperclip, Square } from "lucide-react"
import { hideMarker, routeSend } from "../chat.mjs"
import { ymd } from "../weeks.mjs"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { dayLabel } from "@/components/Board"
import type { Action } from "@/components/CardSheet"
import type { ChatState, Post, Progress } from "@/components/types"
import { cn, s } from "@/lib/utils"
import { t } from "@/copy"

const c = t.chat
const DOT: Record<string, string> = { idle: "bg-muted-foreground", working: "bg-(--ok)", stopped: "bg-primary" }
const NEXT: Record<string, string> = { draft: t.next.view, upload: t.next.upload, failed: t.next.retry, waiting: t.next.answer, make: t.next.make, done: t.next.tomorrow }
const MUTED = "text-xs text-muted-foreground"
const day = (at: unknown) => ymd(new Date(s(at)))

export type PanelApi = { prefill: (text: string) => void; focusQuestion: (id: string) => void }
export type Step = { kind: string; card: Post | null; progress: Progress | null; locked: boolean; send: string; code: string }
type Msg = { role: string; text: unknown; at: string; kind?: string }

/** The Claude chat on the right (spec 5.4, mockup A). App owns the chat process; this draws it and routes the composer. */
export function ChatPanel({ api, chat, st, step, cards, canAct, onAct, onOpen, openCode, send, onError, askStop, setAskStop, trayOk }: {
  api: RefObject<PanelApi | null>
  chat: { send: (text: string) => Promise<boolean>; stop: () => Promise<void>; signIn: () => Promise<void> } | null
  st: ChatState
  step: Step // nextStep(): the app card's live content and the «Файл» target
  cards: Post[]
  canAct: boolean
  onAct: (c: Post, a: Action, text?: string, files?: File[]) => Promise<boolean>
  onOpen: (id: string) => void
  openCode: (prompt: string) => void
  send: (text: string) => void // ChatHooks.send: one send per press, Claude Code when the chat can't run
  onError: (e: unknown) => void // App's error toast
  askStop: boolean
  setAskStop: (open: boolean) => void
  trayOk: boolean // the menu-bar item is up, so closing the window keeps Claude running
}) {
  const [text, setText] = useState("")
  const [saved, setSaved] = useState<Msg[]>([]) // answers saved this session: shown here, never written to chat.json
  const [answered, setAnswered] = useState<string[]>([])
  const [focusId, setFocusId] = useState("")
  const [skipped, setSkipped] = useState(false) // R18: «Алгасах», Засах or «Файл» send to Claude until «Хариулах» or focusQuestion
  const [signing, setSigning] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const composer = useRef<HTMLDivElement>(null) // the shadcn Textarea takes no ref on React 18
  const pick = useRef<HTMLInputElement>(null)
  const stopBox = useRef<HTMLDialogElement>(null)
  const sending = useRef(false) // a double Enter never sends twice
  const [back, setBack] = useState(() => new Date().toISOString()) // when question mode last began: any chat with Claude after it ends it (R18); state so «Хариулах» re-renders

  const toBottom = () => { const el = list.current; if (el) el.scrollTop = el.scrollHeight }
  const focusBox = () => requestAnimationFrame(() => { toBottom(); composer.current?.querySelector("textarea")?.focus() })
  const ask = (id: string) => { setFocusId(id); setSkipped(false); setBack(new Date().toISOString()); focusBox() }
  useImperativeHandle(api, () => ({ prefill: (v) => { setText((cur) => (cur.trim() ? v + cur : v)); setSkipped(true); focusBox() }, focusQuestion: ask }), [])

  const qs = cards.filter((x) => x.status === "waiting" && !answered.includes(x.id)) // cards arrive in date order
  const active = qs.find((x) => x.id === focusId) ?? qs[0] ?? null
  useEffect(() => { if (active) setFocusId(active.id) }, [active?.id]) // pin it: a refresh that brings an earlier card can't switch the target under typed text
  const to = routeSend(active, skipped, st.messages, back)
  const working = st.status === "working"
  const off = to === "answer" ? !canAct : !["idle", "working", "stopped"].includes(st.status)
  const ph = to === "answer" ? t.answerPh : working ? c.phBusy : c.ph
  const msgs: Msg[] = saved.length ? [...st.messages, ...saved].sort((a, b) => s(a.at).localeCompare(s(b.at))) : st.messages
  const lastNext = msgs.map((m) => m.kind).lastIndexOf("next")
  useEffect(toBottom, [msgs.length, st.activity, active?.id, to, st.status, st.needsCode]) // sticks to the bottom
  useEffect(() => {
    const d = stopBox.current
    if (askStop && !d?.open) d?.showModal()
    if (!askStop && d?.open) d.close()
  }, [askStop])

  const submit = async () => {
    const v = text.trim()
    if (!v || off || sending.current) return
    sending.current = true
    try {
      const q = to === "answer" ? active : null
      if (!(q ? await onAct(q, "answer", v) : await chat?.send(v))) return // refused: the typed text stays
      setText((cur) => (cur.trim() === v ? "" : cur))
      if (q) {
        setSaved((l) => [...l, { role: "saved", text: v, at: new Date().toISOString() }])
        setAnswered((a) => [...a, q.id])
        setFocusId((qs[qs.indexOf(q) + 1] ?? qs.find((x) => x.id !== q.id))?.id ?? "") // the next question, by id
      }
    } catch (e) {
      onError(e) // the typed text stays
    } finally {
      sending.current = false
    }
  }

  const n = step.card
  const file = n?.status === "idea" || n?.status === "waiting" ? n : null // «Файл» never sends a draft or approved post back to idea
  const go = step.send ? () => send(step.send)
    : step.code ? () => openCode(step.code)
    : n && step.kind === "draft" ? () => onOpen(n.id)
    : n && step.kind === "failed" ? () => onAct(n, "retry")
    : n && step.kind === "waiting" ? () => ask(n.id)
    : null
  const next = (
    <Card size="sm" className="gap-2 px-3">
      {n && <p className={MUTED}>{dayLabel(n.date)} · {t.status[n.status] ?? s(n.status)}</p>}
      <p className="font-semibold">{n ? s(n.hook_a) || t.noHook : step.kind === "working" ? c.working : t.cToday.none}</p>
      {step.progress && ( // locked (another Claude) always has fresh progress
        <p className={MUTED}>{step.progress.n} / {step.progress.total} · {s(step.progress.label)}{step.locked && ` · ${c.locked}`}</p>
      )}
      {go && NEXT[step.kind] && <Button size="sm" className="self-start" disabled={step.locked} onClick={go}>{NEXT[step.kind]}</Button>}
    </Card>
  )

  return (
    <aside aria-label={c.title} className="flex w-[370px] shrink-0 flex-col border-l bg-muted/50">
      <header className="flex items-center gap-2 border-b p-3">
        <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">{t.app[0]}</span>
        <div>
          <h2 className="text-sm font-semibold">{c.title}</h2>
          {DOT[st.status] && <p className={cn(MUTED, "flex items-center gap-1.5")}><span className={cn("size-1.5 rounded-full", DOT[st.status])} />{c[st.status]}</p>}
        </div>
      </header>

      <div ref={list} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 text-sm [overflow-wrap:anywhere]">
        {st.envWarn && <p className={MUTED}>{c.envWarn}</p>}
        {msgs.map((m, i) => (
          <Fragment key={i}>
            {i > 0 && day(m.at) !== day(msgs[i - 1].at) && <p className={cn(MUTED, "border-t pt-3 text-center")}>{c.newDay}</p>}
            {m.role === "claude" ? <p className="whitespace-pre-wrap empty:hidden">{hideMarker(s(m.text))}</p>
              : m.role === "app" ? i === lastNext && next
              : <p className="max-w-[92%] self-end rounded-xl bg-accent px-3 py-1 whitespace-pre-wrap">{s(m.text)}</p>}
            {m.role === "saved" && <p className={cn(MUTED, "flex items-center gap-1 self-end")}><Check className="size-3.5" />{c.saved}</p>}
          </Fragment>
        ))}
        {active && to === "claude" && (
          <p className={cn(MUTED, "flex items-center")}>
            {t.next.question} {qs.indexOf(active) + 1} / {qs.length}
            <Button variant="link" size="xs" className="ml-auto" onClick={() => ask(active.id)}>{t.next.answer}</Button>
          </p>
        )}
        {active && to === "answer" && (
          <Card size="sm" className="gap-1.5 px-3">
            <p className={cn(MUTED, "flex items-center")}>
              {t.next.question} {qs.indexOf(active) + 1} / {qs.length} · {dayLabel(active.date)}
              <Button variant="link" size="xs" className="ml-auto text-muted-foreground" onClick={() => setSkipped(true)}>{c.skip}</Button>
            </p>
            <p className="text-muted-foreground">{s(active.hook_a) || t.noHook}</p>
            <p className="border-l-3 border-angle-3 pl-2 font-semibold">{s(active.waiting_on)}</p>
          </Card>
        )}
        {working && <p className={cn(MUTED, "flex items-center gap-2")}><Spinner aria-label={c.working} className="size-3.5" />{st.activity}</p>}
        {st.needsCode && <Button variant="outline" size="sm" className="self-start" onClick={() => openCode("/" + st.needsCode!.replace(/^\//, ""))}>{c.openCode}</Button>}
        {(st.status === "unavailable" || st.status === "signedOut") && (
          <div className="flex flex-col items-start gap-2">
            {/* no reason: full access isn't granted yet (every update resets it), so point at «Эрх өгөх» */}
            <p className="text-muted-foreground">{st.status === "signedOut" ? c.signedOut : c[st.reason] ?? t.readOnly}</p>
            {st.status === "signedOut"
              ? <Button size="sm" disabled={signing} onClick={() => { setSigning(true); chat?.signIn().catch(onError).finally(() => setSigning(false)) }}>{c.signIn}</Button>
              : canAct && <Button size="sm" onClick={() => openCode("/goat-make")}>{c.openCode}</Button>}
          </div>
        )}
      </div>

      <div ref={composer} className="flex flex-col gap-2 px-3 pb-3">
        <Textarea
          value={text}
          disabled={off}
          aria-label={ph}
          placeholder={ph}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }}
          className="max-h-40 bg-card"
        />
        <div className="flex items-center">
          <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={!file || !canAct} onClick={() => pick.current?.click()}><Paperclip />{c.file}</Button>
          <input
            ref={pick}
            type="file"
            multiple
            hidden
            onChange={async (e) => {
              const f = [...(e.target.files ?? [])]
              e.target.value = ""
              if (file && f.length && (await onAct(file, "footage", "", f))) {
                setText((cur) => `(${file.id}-д ${f.length} файл нэмсэн) ${cur}`)
                setSkipped(true) // the line is for Claude
              }
            }}
          />
          {working
            ? <Button variant="outline" size="sm" className="ml-auto" onClick={() => setAskStop(true)}><Square />{c.stop}</Button>
            : <Button size="icon-sm" className="ml-auto" aria-label={c.send} disabled={off || !text.trim()} onClick={submit}><ArrowUp /></Button>}
        </div>
        {working && !trayOk && <p className="text-xs text-muted-foreground">{c.closeWarn}</p>}
      </div>

      {/* shortcut: a native <dialog> in the shadcn AlertDialog's look; base-ui AlertDialog measured +53 KB against a ~20 KB budget (9 Dec). */}
      <dialog
        ref={stopBox}
        role="alertdialog"
        aria-labelledby="stop-ask"
        onClose={() => setAskStop(false)}
        className="m-auto max-w-sm flex-col gap-2 rounded-xl border-0 bg-popover p-4 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 backdrop:bg-black/20 open:flex"
      >
        <h2 id="stop-ask" className="text-base font-medium">{c.stopAsk}</h2>
        {step.progress?.paid && <p className="text-muted-foreground">{c.stopPaid}</p>}
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={() => setAskStop(false)}>{t.close}</Button>
          <Button variant="destructive" onClick={() => { setAskStop(false); chat?.stop().catch(onError) }}>{c.stop}</Button>
        </div>
      </dialog>
    </aside>
  )
}
