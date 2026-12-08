// The Dock icon: an ink tile, a paper "G" and one orange dot, drawn at 256 px.
export function drawIcon(): string {
  const c = document.createElement("canvas")
  c.width = c.height = 256
  const g = c.getContext("2d")!
  g.fillStyle = "#1D1F27"
  g.beginPath()
  g.roundRect(20, 20, 216, 216, 48)
  g.fill()
  g.fillStyle = "#F3F1EC"
  g.font = '800 150px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif'
  g.textAlign = "center"
  g.textBaseline = "alphabetic"
  g.fillText("G", 120, 182)
  g.fillStyle = "#D8431E"
  g.beginPath()
  g.arc(188, 172, 14, 0, Math.PI * 2)
  g.fill()
  return c.toDataURL("image/png")
}
