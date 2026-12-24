import { useState } from "react"

/** Copies the text. Where the browser refuses, `select` lets the user copy it. */
export function useCopy(text: string, select: () => void) {
  const [outcome, setOutcome] = useState<"copied" | "copyFailed">()

  async function copy() {
    try {
      // Browsers offer the clipboard only over HTTPS and on localhost.
      await navigator.clipboard.writeText(text)
      setOutcome("copied")
    } catch {
      select()
      setOutcome("copyFailed")
    }
  }

  return { copy, outcome }
}
