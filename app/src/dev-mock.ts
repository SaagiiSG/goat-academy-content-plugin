// Dev only: a fake desktop over in-memory fixture cards, one per column. Imported under import.meta.env.DEV.
const mk = (id: string, status: string, hook: string) => ({
  id, status, date: "2026-12-10", hook, waiting_on: status === "waiting" ? "таны хариу" : null,
  platforms: ["instagram"], uploaded: { meta: null }, history: ["2026-12-01 09:00 · dev · new → idea"],
})
const files = new Map<string, string>()
const put = (p: string, o: unknown) => files.set(p, typeof o === "string" ? o : JSON.stringify(o))
const H = "~/.goat-academy"
;[["idea", "MOCK санаа"], ["draft", "MOCK ноорог"], ["waiting", "MOCK хүлээж"], ["approved", "MOCK батлагдсан"], ["scheduled", "MOCK товлосон"], ["posted", "MOCK нийтлэгдсэн"]]
  .forEach(([s, h], i) => put(`${H}/posts/p000${i + 1}/card.json`, mk(`p000${i + 1}`, s, h)))
put(`${H}/state.json`, { setup_done: true })
put(`${H}/plan/2026-12-08.json`, { id: "2026-12-08", start: "2026-12-08", end: "2027-01-04" })

const kids = (dir: string) => {
  const seen = new Map<string, boolean>()
  for (const k of files.keys()) if (k.startsWith(dir + "/")) {
    const rest = k.slice(dir.length + 1), [n, ...more] = rest.split("/")
    seen.set(n, more.length > 0)
  }
  return [...seen].map(([name, isDirectory]) => ({ name, isFile: !isDirectory, isDirectory, isSymbolicLink: false }))
}

export const mockDesktop = {
  fs: {
    async readFile(p: string) { const v = files.get(p); if (v === undefined) throw new Error("ENOENT " + p); return v },
    async writeFile(p: string, d: string | Uint8Array) { files.set(p, typeof d === "string" ? d : "") },
    async appendFile(p: string, d: string) { files.set(p, (files.get(p) ?? "") + d) },
    async readdir(p: string) { return kids(p) },
    async exists(p: string) { return p === H || files.has(p) || kids(p).length > 0 },
    async mkdir() {},
    async rename(a: string, b: string) { files.set(b, files.get(a)!); files.delete(a) },
  },
  shell: { async openPath() {} },
  notification: { async show() {} },
}
