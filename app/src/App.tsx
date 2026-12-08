import { LayoutGrid } from "lucide-react"
import { Button } from "@/components/ui/button"

export function App() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-4">
      <Button size="lg">
        <LayoutGrid />
        GOAT студи
      </Button>
    </main>
  )
}
