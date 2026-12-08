// The Dock icon: a pixel goat (horns, ears, beard) on an ink tile, drawn at 256 px.
const ART = [
  ".PP..........PP.",
  "..PP........PP..",
  "...PP......PP...",
  "...XXXXXXXXXX...",
  "XXXXXXXXXXXXXXXX",
  "XX.XEEXXXXEEX.XX",
  "X..XXXXXXXXXX..X",
  "....XXXXXXXX....",
  ".....XXXXXX.....",
  ".....XXXXXX.....",
  "......PPPP......",
  "......PPPg......",
  ".......PPg......",
  ".......Pg.......",
  "........P.......",
]
const COLORS: Record<string, string> = { X: "#D8431E", E: "#1D1F27", P: "#F3F1EC", g: "#6B6860" }

export function drawIcon(): string {
  const c = document.createElement("canvas")
  c.width = c.height = 256
  const g = c.getContext("2d")!
  g.fillStyle = "#1D1F27"
  g.beginPath()
  g.roundRect(20, 20, 216, 216, 48)
  g.fill()
  // 10 px cells on whole-pixel offsets, so every edge stays crisp.
  const s = 10, x0 = 128 - ART[0].length * s / 2, y0 = Math.round(128 - ART.length * s / 2)
  ART.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ".") return
    g.fillStyle = COLORS[ch]
    g.fillRect(x0 + x * s, y0 + y * s, s, s)
  }))
  return c.toDataURL("image/png")
}
