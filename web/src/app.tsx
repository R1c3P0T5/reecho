import { ServerStatus } from "@/components/server-status"
import { ThemeSwitch } from "@/components/theme-switch"

export function App() {
  return (
    <>
      <header className="flex h-12 items-center justify-between border-b px-4 sm:px-6">
        <h1 className="font-semibold text-base">Reecho</h1>
        <ThemeSwitch />
      </header>
      <main className="p-4 sm:p-6">
        <ServerStatus />
      </main>
    </>
  )
}
