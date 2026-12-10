import { useCallback, useEffect, useRef, useState } from "react"
import { appendTaste, cacheBoard, cachedBoard, loadBoard, openClaudeCode, queueRequest, saveFootage, setStatus } from "./data.mjs"
import { drawIcon } from "./icon"
import { errText, t } from "./copy"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { cn } from "@/lib/utils"
import { Board } from "@/components/Board"
import { CardSheet, type Action } from "@/components/CardSheet"
import { InstallGate } from "@/components/InstallGate"
import { TopStrip } from "@/components/TopStrip"
import { StatsView } from "@/components/Views"
import { MonthView } from "@/components/MonthView"
import { SettingsView } from "@/components/SettingsView"
import { StrategyView } from "@/components/StrategyView"
import { TodayView } from "@/components/TodayView"

type Post = Record<string, any>
// Always the same object: options that differ from the window's rebuild it and reload the page.
const WINDOW = { width: 1100, height: 720, titleBarStyle: "hiddenInset", dragHeight: 36 }
const STUDIO = "studio" // busy key for the strip's make-next button
const VIEWS = ["today", "month", "strategy", "board", "stats"]
const START_KEY = "goat-studio-start"
const savedStart = () => { try { const v = localStorage.getItem(START_KEY) ?? ""; return VIEWS.includes(v) ? v : "today" } catch { return "today" } }
const firstView = () => (import.meta.env.DEV && [...VIEWS, "settings"].includes(location.hash.slice(1)) ? location.hash.slice(1) : savedStart())

async function getDesktop(): Promise<any> {
  if (import.meta.env.DEV) return location.search.includes("ro") ? null : (await import("./dev-mock")).mockDesktop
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
  const full = perm === "granted"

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

  useEffect(() => {
    if (full) refresh()
    // Full access on: refresh the board. Not yet: the state can still be settling, so look again.
    const id = setInterval(() => document.visibilityState === "visible" && (full ? refresh() : desktop?.fs && recheck()), 5000)
    return () => clearInterval(id)
  }, [full, refresh, recheck, desktop])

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

  const run = async (key: string, fn: () => Promise<string>) => {
    if (inflight.current.has(key)) return
    inflight.current.add(key)
    setBusy((b) => [...b, key])
    try {
      say(await fn())
      setOpenId((id) => (id === key ? null : id)) // close only if the sheet still shows this card
    } catch (e) {
      say(errText(e), true)
    } finally {
      inflight.current.delete(key)
      setBusy((b) => b.filter((k) => k !== key))
      refresh()
    }
  }

  // 8 Dec spike: room.sendToClaudeSession has no session from the installed window, so the hook picks requests up.
  // «Дараагийнхыг хийх» also opens a Claude Code session with /goat-make typed in; answers just queue.

  // Request first, status second. A failed queue write changes nothing, so the typed text stays in the box.
  // A failed status write (stale) still leaves the request file, and goat-make step 1 re-makes the card from it.
  const request = async (c: Post | null, kind: string, text = "") => {
    if (c && kind === "change") await appendTaste(desktop, c.id, "change", text)
    await queueRequest(desktop, { kind, card: c?.id ?? "", text })
    let done = t.queuedToast
    if (c) await setStatus(desktop, c, "idea", { note: kind }).catch(() => (done = t.queuedAnyway))
    if (kind === "make-next") await openClaudeCode(desktop, "/goat-make").then(() => (done = t.openedCode), () => {})
    return done
  }

  const act = (c: Post) => (a: Action, text = "", files: File[] = []) =>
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
        case "answer":
          return request(c, a, text)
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
  const home = {
    plan, cards, pending, canAct, state: board?.state ?? {}, results: board?.results ?? [],
    busy: (id: string) => busy.includes(id),
    onOpen: setOpenId,
    onAct: (c: Post, a: Action, text = "", files: File[] = []) => act(c)(a, text, files),
    onMakeNext: () => run(STUDIO, () => request(null, "make-next")),
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-9 shrink-0 items-center justify-center gap-1.5 text-xs font-semibold select-none [-webkit-app-region:drag] [app-region:drag]">
        <span className="size-1.5 rounded-full bg-primary" aria-hidden />
        {t.app}
      </header>
      <TopStrip
        views={VIEWS}
        view={view}
        onView={setView}
        waiting={cards.filter((c) => c.status === "waiting" || c.status === "failed").length}
        skipped={cards.filter((c) => c.status === "skipped").length}
        showSkipped={showSkipped}
        onToggleSkipped={() => setShowSkipped((v) => !v)}
        onMakeNext={home.onMakeNext}
        busy={busy.includes(STUDIO)}
        canAct={canAct}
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
