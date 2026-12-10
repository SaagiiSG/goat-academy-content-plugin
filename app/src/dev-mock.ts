// Dev only: a fake desktop over in-memory fixture cards, at least one per column. Imported under import.meta.env.DEV.
import { ENV_CMD } from "./chat.mjs"

const files = new Map<string, string>()
const sizes = new Map<string, number>()
const put = (p: string, o: unknown) => files.set(p, typeof o === "string" ? o : JSON.stringify(o))
const H = "~/.goat-academy"

const base = {
  avatar: "Шинээр кофе шоп нээсэн 25-35 настай эзэн",
  desire: "Өглөө бүр дүүрэн үйлчлүүлэгчтэй байх",
  angle: "Цаг хэмнэнэ",
  format: { name: "Өмнө / Дараа", examples: ["https://www.instagram.com/p/C0ffee1/", "http://not-https.example/x", "javascript:alert(1)"] },
}
type Fx = [string, string, string, string, string[], string, Record<string, unknown>?]
const fx: Fx[] = [
  ["idea", "2026-12-14", "12:30", "video-member", ["instagram", "tiktok"], "Кофе шопын эзэд хамгийн их алддаг 3 зүйл"],
  ["idea", "2026-12-16", "19:00", "carousel", ["instagram", "facebook"], "Нэг аяга латте яг хэдэн төгрөгийн ашиг өгдөг вэ"],
  ["draft", "2026-12-10", "12:30", "carousel", ["instagram", "facebook"], "Өглөөний дараалал 15 минутаас 4 минут болсон түүх"],
  ["draft", "2026-12-11", "20:00", "video-ai", ["tiktok"], "Шинэ эзэд меню дээрээ хийдэг ганц алдаа"],
  ["waiting", "2026-12-12", "12:30", "video-member", ["instagram", "tiktok"], "Анхны өдрөө би юунаас хамгийн их айж байсан бэ",
    { waiting_on: "Анх кофе шопоо нээхдээ хамгийн их юунаас айж байсан бэ? Нэг жишээ бичээрэй." }],
  ["failed", "2026-12-09", "19:00", "video-member", ["tiktok"], "Баристагаа 2 долоо хоногт сургах арга"],
  ["approved", "2026-12-13", "12:30", "carousel", ["instagram", "facebook"], "Үйлчлүүлэгч дахин ирэх 5 шалтгаан"],
  ["scheduled", "2026-12-08", "12:30", "video-member", ["instagram", "facebook", "tiktok"], "Өдөрт 200 аяга: бидний өглөөний систем"],
  ["posted", "2026-12-03", "12:30", "carousel", ["instagram"], "Кофе шопын түрээсээ хэрхэн тооцох вэ"],
  ["posted", "2026-12-05", "20:00", "video-ai", ["tiktok"], "Шинэ эзний 30 хоног"],
  ["skipped", "2026-12-15", "12:30", "carousel", ["instagram"], "Кофены үрийн 4 төрөл"],
]
const ANGLES = ["Цаг хэмнэнэ", "Мөнгө хэмнэнэ", "Анхны 30 хоногоо давах"]
const ev = (pl: string[]) => [...(pl.some((p) => p !== "tiktok") ? ["meta"] : []), ...(pl.includes("tiktok") ? ["tiktok"] : [])]
fx.forEach(([status, date, time, media, platforms, hook, extra], i) => {
  const id = `p${String(i + 1).padStart(4, "0")}`
  const events = ev(platforms)
  const history = ["2026-12-01 09:00 · claude · new → idea"]
  if (["draft", "approved", "scheduled", "posted", "failed"].includes(status)) history.push("2026-12-07 21:10 · claude · idea → draft")
  if (["approved", "scheduled", "posted", "failed"].includes(status)) history.push("2026-12-08 08:02 · app · draft → approved")
  if (status === "failed") history.push("2026-12-08 11:40 · claude · approved → failed · TikTok upload refused: video over 10 min")
  if (status === "waiting") history.push("2026-12-07 21:30 · claude · idea → waiting · story needed")
  if (status === "skipped") history.push("2026-12-08 08:05 · app · idea → skipped")
  put(`${H}/posts/${id}/card.json`, {
    ...base, angle: ANGLES[i % 3], mission: ["attract", "nurture", "position", "convert"][i % 4], id, plan: "2026-12-08", date, status, media, platforms, hook_a: hook, hook_b: "Нэг өөрчлөлт, хоёр дахин их дараалал",
    times: Object.fromEntries(events.map((e) => [e, e === "tiktok" ? "20:00" : time])),
    uploaded: Object.fromEntries(events.map((e) => [e, null])), waiting_on: null, ...extra, history,
  })
})
put(`${H}/posts/p0003/script.md`, "Слайд 1: Өглөөний дараалал 15 минутаас 4 минут болсон түүх\nСлайд 2: Асуудал: нэг кассчин, гурван захиалгын суваг\nСлайд 3: Шийдэл: урьдчилсан захиалга + 2 цэгтэй касс\nСлайд 4: Үр дүн: 4 минут, 30% илүү борлуулалт\nСлайд 5: CTA: Профайл дээрх линкээр үнэгүй зөвлөгөө аваарай")
put(`${H}/posts/p0003/caption.md`, "Өглөөний дараалал 15 минутаас 4 минут болсон нь ганц өөрчлөлтөөс болсон.\n\nТаны кофе шоп дээр хамгийн удаан алхам аль нь вэ? Коммент дээр бичээрэй.\n\n#кофешоп #бизнес #улаанбаатар")
put(`${H}/posts/p0004/script.md`, "0-1 сек: Шинэ эзэд меню дээрээ хийдэг ганц алдаа\n1-6 сек: 40 зүйлтэй меню = удаан шийдвэр = урт дараалал\n6-12 сек: 12 зүйлээр эхэл, хамгийн их зарагддаг 3-ыг дээр нь тавь")
put(`${H}/posts/p0004/video.mp4`, "")
sizes.set(`${H}/posts/p0004/video.mp4`, 42 * 1024 * 1024)

// Slide previews: drawn once on a canvas, stored as base64 PNG like real files read with "base64".
;["Өглөөний дараалал", "Асуудал", "Шийдэл", "Үр дүн", "CTA"].forEach((label, i) => {
  const c = document.createElement("canvas")
  c.width = 216; c.height = 270
  const g = c.getContext("2d")!
  g.fillStyle = i % 2 ? "#FBEDE6" : "#1D1F27"; g.fillRect(0, 0, 216, 270)
  g.fillStyle = i % 2 ? "#111111" : "#F3F1EC"; g.font = "800 22px -apple-system, sans-serif"; g.fillText(label, 16, 48)
  g.fillStyle = "#D8431E"; g.beginPath(); g.arc(24, 240, 6, 0, 7); g.fill()
  put(`${H}/posts/p0003/slides/slide-0${i + 1}.png`, c.toDataURL("image/png").split(",")[1])
})

put(`${H}/state.json`, { setup_done: true })
put(`${H}/plan/2026-12-08.json`, {
  id: "2026-12-08", start: "2026-12-08", end: "2027-01-04", posts_per_week: 4,
  goal: "Instagram-аас сард 30 шинэ үйлчлүүлэгч", avatar: base.avatar,
  angles: ANGLES, mix: { attract: 7, nurture: 2, position: 5, convert: 2 },
})
put(`${H}/results.md`, [
  "| date | platform | card id | format | idea id | hook | views 48h | views 7d | likes | comments | saves | notes |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|",
  "| 2026-12-03 | instagram | p0009 | Өмнө / Дараа | I-0001 | Түрээс | 1.4K | 2,310 | 88 | 12 | 31 | |",
  "| 2026-12-05 | tiktok | p0010 | Өмнө / Дараа | I-0002 | 30 хоног | 640 | | 21 | 3 | | |",
].join("\n"))
put(`${H}/requests/20261208-090000-p0001-change.json`, { kind: "change", card: "p0001", text: "богинохон", at: "2026-12-08T09:00:00Z", by: "app" })

// ?real: Saagii's own plan and cards from app/.dev-real.json (git-ignored, never committed: the repo is public).
const real = Object.values(import.meta.glob("../.dev-real.json", { eager: true, import: "default" }))[0] as any
if (real && location.search.includes("real")) {
  for (const k of [...files.keys()]) if (/\/(posts|plan|requests)\/|results\.md$/.test(k)) files.delete(k)
  for (const c of real.cards) put(`${H}/posts/${c.id}/card.json`, { history: [], uploaded: {}, ...c })
  put(`${H}/plan/${real.plan.id}.json`, real.plan)
  put(`${H}/state.json`, { setup_done: true, ...real.state })
}

// ?progress: a fresh progress.json, so Өнөөдөр shows the working card at 3 / 7.
if (location.search.includes("progress")) put(`${H}/progress.json`, { card: "p0001", n: 3, total: 7, label: "Слайд зурж байна", paid: false, at: new Date().toISOString() })

// Chat fakes: a claude binary, `auth status`, the login-shell env, and a process that answers every stdin line.
// ?chat=off: no binary and every exec fails, to show the panel's fallback.
const chatOff = location.search.includes("chat=off")
if (!chatOff) put("/Users/dev/.local/bin/claude", "")
const ok = (stdout: string) => ({ stdout, stderr: "", code: 0 })
const tool = (description: string) => ({ type: "assistant", message: { content: [{ type: "tool_use", name: "Bash", input: { description } }] } })
function fakeClaude() {
  const h: Record<string, ((...a: unknown[]) => void)[]> = {}
  const on = (k: string) => (name: string, f: (...a: unknown[]) => void) => void (h[k + name] ??= []).push(f)
  const fire = (k: string, ...a: unknown[]) => h[k]?.forEach((f) => f(...a))
  const out = (ev: unknown) => fire("outdata", JSON.stringify(ev) + "\n")
  const timers: ReturnType<typeof setTimeout>[] = []
  let first = true
  return {
    stdout: { on: on("out") },
    stderr: { on: on("err") },
    on: on(""),
    stdin: {
      async write() {
        if (first) out({ type: "system", subtype: "init", session_id: "dev", permissionMode: "auto" })
        first = false
        const reply = { type: "assistant", message: { content: [{ type: "text", text: "Бэлэн боллоо. Слайдуудыг Өнөөдөр хэсэгт батлуулахаар тавьлаа." }] } }
        const steps: [number, unknown][] = [[1000, tool("Картын санааг уншиж байна")], [2000, tool("Слайд зурж байна")], [3000, reply], [3000, { type: "result", subtype: "success", is_error: false, result: "" }]]
        for (const [ms, ev] of steps) timers.push(setTimeout(() => out(ev), ms))
      },
      async end() {},
    },
    async kill() { timers.forEach(clearTimeout); setTimeout(() => fire("exit", 0)) },
  }
}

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
    async stat(p: string) { const v = files.get(p); if (v === undefined) throw new Error("ENOENT " + p); return { size: sizes.get(p) ?? v.length, isFile: true } },
    async mkdir() {},
    async rename(a: string, b: string) { files.set(b, files.get(a)!); files.delete(a) },
  },
  shell: { async openPath() {} },
  os: { async homedir() { return "/Users/dev" }, async platform() { return "darwin" }, async username() { return "dev" } },
  childProcess: {
    async exec(cmd: string) {
      if (chatOff) throw new Error("exec off")
      if (cmd.endsWith("auth status")) return ok('{"loggedIn":true}')
      return ok(cmd === ENV_CMD ? "profile noise\n__GOAT_ENV__\0PATH=/usr/bin\0KIE_API_KEY=dev\0" : "")
    },
    spawn() { if (chatOff) throw new Error("spawn off"); return fakeClaude() },
  },
  notification: { async show() {} },
  permissions: { async state() { return "granted" } },
}
