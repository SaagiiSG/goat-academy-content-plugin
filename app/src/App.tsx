import { useCallback, useEffect, useRef, useState } from "react"
import { appendTaste, cacheBoard, cachedBoard, loadBoard, openClaudeCode, queueRequest, saveFootage, setStatus } from "./data.mjs"
import { createChat } from "./chat-run.mjs"
import { nextStep } from "./today.mjs"
import { drawIcon, drawTrayIcon } from "./icon"
import { errText, t } from "./copy"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { cn } from "@/lib/utils"
import { Board } from "@/components/Board"
import { CardSheet, type Action } from "@/components/CardSheet"
import { ChatPanel, type PanelApi, type Step } from "@/components/ChatPanel"
import { InstallGate } from "@/components/InstallGate"
import { TopStrip } from "@/components/TopStrip"
import { StatsView } from "@/components/Views"
import { MonthView } from "@/components/MonthView"
import { SettingsView } from "@/components/SettingsView"
import { StrategyView } from "@/components/StrategyView"
import { TodayView } from "@/components/TodayView"
import type { ChatHooks, ChatState } from "@/components/types"

type Post = Record<string, any>
// Always the same object: options that differ from the window's rebuild it and reload the page.
const WINDOW = { width: 1100, height: 720, titleBarStyle: "hiddenInset", dragHeight: 36 }
const VIEWS = ["today", "month", "strategy", "board", "stats"]
const START_KEY = "goat-studio-start"
const savedStart = () => { try { const v = localStorage.getItem(START_KEY) ?? ""; return VIEWS.includes(v) ? v : "today" } catch { return "today" } }
const firstView = () => (import.meta.env.DEV && [...VIEWS, "settings"].includes(location.hash.slice(1)) ? location.hash.slice(1) : savedStart())

async function getDesktop(): Promise<any> {
  if (import.meta.env.DEV) return new URLSearchParams(location.search).has("ro") ? null : (await import("./dev-mock")).mockDesktop // "?progress" holds "ro" too
  return (await (window as any).claude?.use?.("desktop")?.catch(() => null)) ?? null
}

/** "full-access" state, read without asking (asking needs a click). */
async function fullAccess(d: any): Promise<string> {
  if (!d?.fs) return "unavailable"
  return d.permissions?.state("full-access").catch(() => "unavailable") ?? "unavailable"
}

export function App() {
  const [desktop, setDesktop] = useState<any>(null)
  const [perm, setPerm] = useState("")
  const [board, setBoard] = useState<any>(() => cachedBoard())
  const [loadError, setLoadError] = useState("")
  const [openId, setOpenId] = useState<string | null>(null)
  const [showSkipped, setShowSkipped] = useState(false)
  const [view, setView] = useState(firstView)
  const [start, setStart] = useState(savedStart)
  const [busy, setBusy] = useState<string[]>([])
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const inflight = useRef(new Set<string>()) // sync guard: a double click never starts two writes
  const seen = useRef<Map<string, string> | null>(null)
  const loading = useRef(false)
  const again = useRef(false)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const toastRef = useRef<HTMLDivElement>(null)
  const [chatState, setChatState] = useState<ChatState | null>(null)
  const [trayOk, setTrayOk] = useState(false)
  const [askStop, setAskStop] = useState(false) // the stop confirmation: ChatPanel draws it, the menu bar can open it too
  const chat = useRef<ReturnType<typeof createChat> | null>(null)
  const panel = useRef<PanelApi>(null)
  const sending = useRef(false) // a next-step button's send is in flight
  const full = perm === "granted"
  const canChat = full && !!desktop?.childProcess && !!desktop?.os
  const running = chatState?.status === "working"

  const recheck = useCallback(async (d = desktop) => setPerm(await fullAccess(d)), [desktop])

  useEffect(() => {
    getDesktop().then((d) => {
      setDesktop(d)
      d?.window?.setOptions(WINDOW).catch(() => {})
      d?.app?.dock.setIcon(drawIcon()).catch(() => {})
      return recheck(d)
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(async () => {
    if (!desktop || !full) return
    if (loading.current) return void (again.current = true)
    loading.current = true
    try {
      const b = await loadBoard(desktop)
      const prev = seen.current
      if (prev)
        for (const c of b.cards as Post[])
          if ((c.status === "draft" || c.status === "waiting") && prev.get(c.id) !== c.status)
            desktop.notification?.show({ body: ((c.status === "draft" ? t.notifyDraft : t.notifyWaiting) + String(c.hook_a ?? c.id)).slice(0, 300) }).catch(() => {})
      seen.current = new Map(b.cards.map((c: Post) => [c.id, c.status]))
      setBoard(b)
      cacheBoard(b)
      setLoadError("")
    } catch (e) {
      setLoadError(errText(e))
    } finally {
      loading.current = false
      if (again.current) {
        again.current = false
        refresh()
      }
    }
  }, [desktop, full])

  // One chat per window. check() costs no Claude usage; the greeting needs it idle.
  useEffect(() => {
    if (!canChat || chat.current) return
    const c = (chat.current = createChat(desktop, setChatState))
    c.check().then(() => ["idle", "stopped"].includes(c.state().status) && c.greet()).catch((e: unknown) => say(errText(e), true))
  }, [canChat, desktop])

  useEffect(() => {
    if (full) refresh() // also once when a turn starts or stops
    // Full access on: refresh the board. Not yet: the state can still be settling, so look again.
    // While Claude works, keep refreshing with the window hidden too: the menu-bar title and the "draft ready" notification need it.
    const id = setInterval(() => (running || document.visibilityState === "visible") && (full ? refresh() : desktop?.fs && recheck()), 5000)
    return () => clearInterval(id)
  }, [full, refresh, recheck, desktop, running])

  // shortcut: one toast at a time, on the shadcn Alert (sonner alone was ~30 KB of the 150 KB budget).
  const say = (text: string, error = false) => {
    setToast({ text, error })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), error ? 8000 : 5000)
  }

  useEffect(() => {
    const el = toastRef.current
    try {
      el?.hidePopover()
      if (toast) el?.showPopover() // re-show puts it on top of a dialog opened since
    } catch { /* no popover support: the toast stays hidden, the board still updates */ }
  }, [toast])

  /** Resolves true when the write went through, so the chat keeps the typed text when it did not. */
  const run = async (key: string, fn: () => Promise<string>) => {
    if (inflight.current.has(key)) return false
    inflight.current.add(key)
    setBusy((b) => [...b, key])
    try {
      const m = await fn()
      if (m) say(m)
      setOpenId((id) => (id === key ? null : id)) // close only if the sheet still shows this card
      return true
    } catch (e) {
      say(errText(e), true)
      return false
    } finally {
      inflight.current.delete(key)
      setBusy((b) => b.filter((k) => k !== key))
      refresh()
    }
  }

  // 8 Dec spike: room.sendToClaudeSession has no session from the installed window, so the hook picks requests up.
  // Request first, status second. A failed queue write changes nothing, so the typed text stays in the box.
  // A failed status write (stale) still leaves the request file, and goat-make step 1 re-makes the card from it.
  const request = async (c: Post, kind: string, text = "") => {
    if (kind === "change") await appendTaste(desktop, c.id, "change", text)
    await queueRequest(desktop, { kind, card: c.id, text })
    return setStatus(desktop, c, "idea", { note: kind }).then(() => t.queuedToast, () => t.queuedAnyway)
  }

  /** quiet: the chat panel shows its own «Хадгаллаа» line, so its answers get no toast. */
  const act = (c: Post, quiet = false) => (a: Action, text = "", files: File[] = []) =>
    run(c.id, async () => {
      const taste = async (verdict: string) => text && (await appendTaste(desktop, c.id, verdict, text))
      switch (a) {
        case "approve":
          await setStatus(desktop, c, "approved")
          await taste("approved")
          return t.approved
        case "skip":
          await setStatus(desktop, c, "skipped")
          await taste("skipped")
          return t.skippedToast
        case "change":
          return request(c, a, text)
        case "answer":
          return request(c, a, text).then((m) => (quiet ? "" : m))
        case "footage":
          await saveFootage(desktop, c.id, files) // throws before any write when a file is over 500 MB
          return request(c, "footage", files.map((f) => f.name).join(", "))
        case "retry":
          await setStatus(desktop, c, "approved", { note: "retry" })
          return t.retried
        case "restore":
          await setStatus(desktop, c, "idea", { note: "restore" })
          return t.restored
      }
    })

  const cards: Post[] = board?.cards ?? []
  const pending = new Set<string>((board?.pendingRequests ?? []).map((r: Post) => r.card))
  const open = cards.find((c) => c.id === openId) ?? null
  const plan = board?.plan ?? null
  const canAct = full && !board?.missing
  const pickStart = (v: string) => {
    setStart(v)
    try { localStorage.setItem(START_KEY, v) } catch { /* storage may be blocked: the choice lasts this session */ }
  }
  const cs: ChatState = chatState ?? { status: !perm || canChat ? "checking" : "unavailable", reason: "", envWarn: false, messages: [], activity: "", needsCode: null }
  const progress = board?.progress ?? null
  const step: Step = nextStep(cards, { progress, running, state: board?.state ?? {}, now: new Date(), turnAt: cs.turnAt, endedAt: cs.endedAt })
  const trayTitle = running ? (step.progress ? `${step.progress.n}/${step.progress.total}` : "…") : ""
  // The item goes away on reload, so set it on every load. Only when already granted: never prompt from here.
  useEffect(() => {
    if (!desktop?.tray) return
    let live = true
    ;(async () => {
      const ok = (await desktop.permissions?.state("menu-bar").catch(() => "")) === "granted" &&
        (await desktop.tray.set({
          icon: drawTrayIcon(), title: trayTitle, toolTip: t.app,
          menu: [
            { label: t.chat.open, click: () => desktop.window.show() },
            ...(running ? [{ label: t.chat.stop, click: () => desktop.window.show().then(() => setAskStop(true)) }] : []),
          ],
        }).catch(() => false))
      if (live) setTrayOk(!!ok)
    })()
    return () => { live = false }
  }, [desktop, perm, running, trayTitle])
  const onError = (e: unknown) => say(errText(e), true)
  const openCode = (prompt: string) => void openClaudeCode(desktop, prompt).catch(onError)
  const chatHooks: ChatHooks = {
    activity: cs.activity, openCode,
    // send() waits out the first check. Still unusable (signed out, unavailable, no chat): Claude Code opens with the text typed in. A double press sends once.
    send: (text) => {
      if (sending.current) return
      sending.current = true
      Promise.resolve(chat.current?.send(text)).then((ok) => ok || openCode(text), onError).finally(() => (sending.current = false))
    },
    prefill: (text) => panel.current?.prefill(text),
    focusQuestion: (id) => panel.current?.focusQuestion(id),
  }
  const home = {
    plan, cards, pending, canAct, state: board?.state ?? {}, results: board?.results ?? [], chat: chatHooks, step,
    desktop: full ? desktop : null,
    busy: (id: string) => busy.includes(id),
    onOpen: setOpenId,
    onAct: (c: Post, a: Action, text = "", files: File[] = []) => act(c)(a, text, files),
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-9 shrink-0 items-center justify-center gap-1.5 text-xs font-semibold select-none [-webkit-app-region:drag] [app-region:drag]">
        <span className="size-1.5 rounded-full bg-primary" aria-hidden />
        {t.app}
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopStrip
            views={VIEWS}
            view={view}
            onView={setView}
            waiting={cards.filter((c) => c.status === "waiting" || c.status === "failed").length}
            skipped={cards.filter((c) => c.status === "skipped").length}
            showSkipped={showSkipped}
            onToggleSkipped={() => setShowSkipped((v) => !v)}
          />
          {!full && perm && <InstallGate desktop={desktop} perm={perm} onRecheck={() => recheck()} />}
          {loadError && (
            <div className="gutter pt-3">
              <Alert variant="destructive"><AlertTitle>{t.loadFail} {loadError}</AlertTitle></Alert>
            </div>
          )}
          {board?.missing ? (
            <div className="gutter pt-3">
              <Alert><AlertTitle>{t.missing}</AlertTitle></Alert>
            </div>
          ) : (
            <>
              {view === "today" && <TodayView {...home} />}
              {view === "month" && <MonthView {...home} />}
              {view === "strategy" && <StrategyView {...home} />}
              {view === "board" && <Board cards={cards} pending={pending} showSkipped={showSkipped} onOpen={setOpenId} />}
              {view === "stats" && <StatsView plan={plan} cards={cards} results={board?.results ?? []} />}
              {view === "settings" && <SettingsView views={VIEWS} start={start} onStart={pickStart} />}
            </>
          )}
        </div>
        <ChatPanel
          api={panel}
          chat={chat.current}
          st={cs}
          step={step}
          cards={cards}
          canAct={canAct}
          onAct={(c, a, text, files) => act(c, true)(a, text, files)}
          onOpen={setOpenId}
          openCode={openCode}
          send={chatHooks.send}
          onError={onError}
          askStop={askStop}
          setAskStop={setAskStop}
          trayOk={trayOk}
        />
      </div>
      <CardSheet
        card={open}
        desktop={full ? desktop : null}
        busy={!!open && busy.includes(open.id)}
        queued={!!open && pending.has(open.id)}
        onClose={() => setOpenId(null)}
        onAction={(a, text, files) => open && act(open)(a, text, files)}
      />
      {/* A manual popover sits in the top layer, so the toast shows above the open card dialog too. */}
      <div
        ref={toastRef}
        {...({ popover: "manual" } as object)}
        className="inset-x-0 top-auto bottom-0 mx-auto mb-[max(16px,env(safe-area-inset-bottom,0px))] w-fit max-w-[calc(100%-32px)] overflow-visible border-0 bg-transparent p-0"
      >
        {toast && (
          <Alert variant={toast.error ? "destructive" : "default"} aria-live="polite" className={cn("max-w-md shadow-lg", !toast.error && "bg-popover")}>
            <AlertTitle className="[overflow-wrap:anywhere]">{toast.text}</AlertTitle>
          </Alert>
        )}
      </div>
    </div>
  )
}
