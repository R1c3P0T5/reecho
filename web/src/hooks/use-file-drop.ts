import { type DragEvent, useState } from "react"

import type { PickedFile } from "@/uploads"

const carriesFiles = ({ dataTransfer }: DragEvent) =>
  dataTransfer.types.includes("Files")

/** Files that were dropped or pasted. */
export function filesOf({ items }: DataTransfer): PickedFile[] {
  return [...items].flatMap((item) => {
    // Only the entry tells a folder from a file.
    const isFolder = item.webkitGetAsEntry()?.isDirectory
    const file = item.getAsFile()
    return file ? [{ file, isFolder }] : []
  })
}

/** Takes files that are dragged onto an element. */
export function useFileDrop(
  onFiles: (files: PickedFile[]) => void,
  disabled: boolean
) {
  const [isOver, setIsOver] = useState(false)
  const handlers = {
    onDragOver: (event: DragEvent) => {
      if (disabled || !carriesFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "copy"
      setIsOver(true)
    },
    onDragLeave: ({ currentTarget, relatedTarget }: DragEvent) => {
      if (!currentTarget.contains(relatedTarget as Node | null)) {
        setIsOver(false)
      }
    },
    onDrop: (event: DragEvent) => {
      if (disabled || !carriesFiles(event)) return
      event.preventDefault()
      setIsOver(false)
      onFiles(filesOf(event.dataTransfer))
    },
  }
  return { isOver, handlers }
}
