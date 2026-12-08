import { useEffect, useState } from "react"
import { Eye } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { t } from "@/copy"

/** Read-only banner: install or open the app, or turn on file access. `perm` is the "full-access" state. */
export function InstallGate({ desktop, perm, onRecheck }: { desktop: any; perm: string; onRecheck: () => void }) {
  const [inst, setInst] = useState("")
  useEffect(() => {
    desktop?.install?.state().then(setInst, () => {})
  }, [desktop])
  const hasFs = !!desktop?.fs
  const install = async () => {
    const r = await desktop.install.request().catch(() => "failed")
    if (r === "installed") setInst("installed")
  }
  const open = () => desktop.install.open?.().catch(() => {})
  const ask = async () => {
    await desktop.permissions.request(["full-access", "notifications"]).catch(() => {})
    onRecheck()
  }
  const manage = async () => {
    await desktop.permissions.manage().catch(() => {})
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
            {hasFs && perm === "prompt" && <Button size="sm" onClick={ask}>{t.allow}</Button>}
            {hasFs && perm === "denied" && <Button size="sm" variant="outline" onClick={manage}>{t.manage}</Button>}
          </div>
        </AlertDescription>
      </Alert>
    </div>
  )
}
