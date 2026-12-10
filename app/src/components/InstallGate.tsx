import { useEffect, useState } from "react"
import { Eye } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { t } from "@/copy"

/** Read-only banner: install or open the app, or turn on file access. `perm` is the "full-access" state. */
export function InstallGate({ desktop, perm, onRecheck }: { desktop: any; perm: string; onRecheck: () => void }) {
  const [inst, setInst] = useState("")
  const [msg, setMsg] = useState("")
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    desktop?.install?.state().then(setInst, () => {})
  }, [desktop])
  const hasFs = !!desktop?.fs
  const install = async () => {
    const r = await desktop.install.request().catch(() => "failed")
    if (r === "installed") setInst("installed")
  }
  const open = () => desktop.install.open?.().catch(() => {})
  // Never swallow the answer: a silent "unavailable" or EPERM looked like a dead button (8 Dec).
  const ask = async () => {
    setMsg("")
    setAsking(true)
    try {
      const st = (await desktop.permissions.request(["full-access", "notifications", "menu-bar"]))?.["full-access"]
      if (st && st !== "granted") setMsg(st === "denied" ? t.permDenied : st === "unavailable" ? t.permUnavailable : t.permAgain)
    } catch (e) {
      setMsg(`${t.permFail} (${String((e as Error)?.message ?? e).split(":")[0]})`)
    }
    setAsking(false)
    onRecheck()
  }
  const manage = async () => {
    setMsg("")
    await desktop.permissions.manage().catch((e: unknown) => setMsg(`${t.permMenu} (${String((e as Error)?.message ?? e).split(":")[0]})`))
    onRecheck()
  }
  return (
    <div className="gutter pt-3">
      <Alert>
        <Eye />
        <AlertTitle>{t.readOnly}</AlertTitle>
        <AlertDescription className="flex flex-col gap-2">
          <ol className="list-decimal pl-4">
            {t.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <div className="flex flex-wrap gap-2">
            {!hasFs && inst === "available" && <Button size="sm" onClick={install}>{t.install}</Button>}
            {!hasFs && inst === "installed" && desktop?.install?.open && <Button size="sm" onClick={open}>{t.openApp}</Button>}
            {hasFs && perm === "prompt" && <Button size="sm" onClick={ask} disabled={asking}>{asking && <Spinner />}{t.allow}</Button>}
            {hasFs && <Button size="sm" variant="outline" onClick={manage}>{t.manage}</Button>}
          </div>
          {(msg || (hasFs && perm === "unavailable")) && <p className="text-sm font-medium text-foreground">{msg || t.permUnavailable} <span className="font-normal text-muted-foreground">[{perm}]</span></p>}
        </AlertDescription>
      </Alert>
    </div>
  )
}
