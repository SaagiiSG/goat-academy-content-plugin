import { defineConfig } from "vite"
import tailwindcss from "@tailwindcss/vite"
import { viteSingleFile } from "vite-plugin-singlefile"
import type { Plugin } from "vite"
// @ts-expect-error -- no @types/node here; only the build runs this file
import { readFileSync, writeFileSync } from "node:fs"

// Minified CSS is one huge line; a member's Claude reads the file in chunks and cuts lines over 2,000 chars.
let outDir = ""
const cssLines: Plugin = {
  name: "css-lines",
  apply: "build",
  configResolved(c) { outDir = c.build.outDir },
  closeBundle() { // the written file, after every plugin (singlefile inlines late)
    const f = `${outDir}/studio.html`
    writeFileSync(f, readFileSync(f, "utf8").replace(/<style[^>]*>[\s\S]*?<\/style>/g, (css: string) => css.replace(/}/g, "}\n")))
  },
}

export default defineConfig({
  plugins: [tailwindcss(), viteSingleFile(), cssLines],
  resolve: {
    alias: { "react/jsx-runtime": "/src/jsx-shim.ts", "@": "/src" },
  },
  server: { fs: { allow: [".."] } }, // R4: dev server imports ../scripts/lib/card-core.mjs
  build: {
    outDir: "../skills/goat-studio/assets",
    emptyOutDir: false,
    // The Claude desktop app is a current Chromium; read-only viewers use current browsers. No old-browser fallbacks.
    target: "es2022",
    cssTarget: ["chrome120", "safari17"],
    minify: "terser",
    cssMinify: "lightningcss",
    terserOptions: { ecma: 2020, compress: { passes: 2 }, format: { max_line_len: 400 } },
    rollupOptions: {
      input: "studio.html",
      external: ["react", "react-dom", "react-dom/client"],
      output: {
        format: "iife",
        globals: { react: "React", "react-dom": "ReactDOM", "react-dom/client": "ReactDOM" },
      },
    },
  },
})
