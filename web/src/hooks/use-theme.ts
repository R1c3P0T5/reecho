import { useState } from "react"

export type Theme = "light" | "dark" | "system"

export function useTheme() {
  const [theme, setTheme] = useState(
    // public/theme.js sets it before the first paint.
    () => document.documentElement.dataset.theme as Theme
  )

  function changeTheme(next: Theme) {
    document.documentElement.dataset.theme = next
    setTheme(next)
    try {
      localStorage.setItem("theme", next)
    } catch {
      // Browsers can block storage.
    }
  }

  return [theme, changeTheme] as const
}
