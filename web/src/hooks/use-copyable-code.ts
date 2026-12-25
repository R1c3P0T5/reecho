import { useRef } from "react"

import { useCopy } from "@/hooks/use-copy"

/** Copies the code. Where the browser refuses, selects the element that shows it. */
export function useCopyableCode(code: string) {
  const codeElement = useRef<HTMLElement>(null)
  const { copy, outcome } = useCopy(code, () => {
    if (codeElement.current) {
      getSelection()?.selectAllChildren(codeElement.current)
    }
  })
  return { codeElement, copy, outcome }
}
