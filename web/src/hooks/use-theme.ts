import { useState } from "react"

import { storeChoice } from "@/stored-choice"

export const themes = ["system", "light", "dark"] as const
export type Theme = (typeof themes)[number]

export function useTheme() {
  const [theme, setTheme] = useState(
    // public/theme.js sets it before the first paint.
    () => document.documentElement.dataset.theme as Theme
  )

  function changeTheme(next: Theme) {
    document.documentElement.dataset.theme = next
    setTheme(next)
    storeChoice("theme", next)
  }

  return [theme, changeTheme] as const
}
