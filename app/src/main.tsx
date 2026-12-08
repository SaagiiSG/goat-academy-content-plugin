/// <reference types="vite/client" />
import { createRoot } from "react-dom/client"
import "./index.css"
import { App } from "./App"

createRoot(document.getElementById("root")!).render(<App />)

if (import.meta.env.DEV) import("./dev-mock").then((m) => { (window as any).__mockDesktop = m.mockDesktop })
