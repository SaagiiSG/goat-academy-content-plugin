import { defineConfig } from "vite"
import tailwindcss from "@tailwindcss/vite"
import { viteSingleFile } from "vite-plugin-singlefile"

export default defineConfig({
  plugins: [tailwindcss(), viteSingleFile()],
  resolve: {
    alias: { "react/jsx-runtime": "/src/jsx-shim.ts", "@": "/src" },
  },
  server: { fs: { allow: [".."] } }, // R4: dev server imports ../scripts/lib/card-core.mjs
  build: {
    outDir: "../skills/goat-studio/assets",
    emptyOutDir: false,
    minify: "terser",
    cssMinify: false,
    terserOptions: { format: { max_line_len: 400 } },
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
