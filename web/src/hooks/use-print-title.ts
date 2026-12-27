import { useEffect } from "react"

/** Gives the page another title while it is printed. */
export function usePrintTitle(title: string) {
  useEffect(() => {
    let shown: string | undefined
    function replace() {
      shown ??= document.title
      document.title = title
    }
    function restore() {
      if (shown !== undefined) document.title = shown
      shown = undefined
    }
    addEventListener("beforeprint", replace)
    addEventListener("afterprint", restore)
    return () => {
      removeEventListener("beforeprint", replace)
      removeEventListener("afterprint", restore)
      restore()
    }
  }, [title])
}
