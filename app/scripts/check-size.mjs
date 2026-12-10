import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const file = fileURLToPath(new URL("../../skills/goat-studio/assets/studio.html", import.meta.url))
const text = readFileSync(file, "utf8")
const bytes = Buffer.byteLength(text)
const longest = Math.max(...text.split("\n").map((l) => l.length))
// 180 KB (R18b, 10 Dec: final-review fixes; R18, 9 Dec: 175 KB for the chat panel). A member's Claude reads it all before publishing.
const ok = bytes <= 184320 && longest <= 2000
console.log(`studio.html ${(bytes / 1024).toFixed(1)} KB (${bytes} bytes), longest line ${longest} - ${ok ? "ok" : "FAIL"}`)
process.exit(ok ? 0 : 1)
