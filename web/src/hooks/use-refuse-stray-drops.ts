import { useEffect } from "react"

/** A browser would open a file that is dropped beside its target, and leave the page. */
export function useRefuseStrayDrops() {
  useEffect(() => {
    function refuse(event: DragEvent) {
      const { dataTransfer, defaultPrevented } = event
      if (defaultPrevented || !dataTransfer?.types.includes("Files")) return
      event.preventDefault()
      dataTransfer.dropEffect = "none"
    }
    addEventListener("dragover", refuse)
    addEventListener("drop", refuse)
    return () => {
      removeEventListener("dragover", refuse)
      removeEventListener("drop", refuse)
    }
  }, [])
}
