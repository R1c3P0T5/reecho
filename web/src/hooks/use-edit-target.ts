import { createContext, type RefObject, useContext } from "react"

import type { MakeEdit } from "@/markdown-edits"

export type ApplyEdit = (makeEdit: MakeEdit) => void

/** The Markdown editor of the page that takes text from beside it. */
export const EditTarget = createContext<RefObject<ApplyEdit | null> | null>(
  null
)

/** Edits the text of that editor, and gives it the focus. */
export function useEditTarget(): ApplyEdit {
  const editor = useContext(EditTarget)
  return (makeEdit) => editor?.current?.(makeEdit)
}
