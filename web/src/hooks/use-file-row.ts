import { useRef } from "react"

import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"
import { itemId, teamFilesHeadingId } from "@/hooks/use-item-to-focus"

/**
 * The props of the row of a team file. A deletion, a restore and their like replace the row, and the focus in it goes to
 * the new row of the file, or to the heading where no row shows it.
 */
export function useFileRow(attachmentId: string) {
  const ref = useRef<HTMLLIElement>(null)
  const id = itemId("file", attachmentId)
  useFocusAfterUnmount(ref, () => {
    const row = document.getElementById(id)
    // A row in folded deleted files takes no focus.
    return row && !row.closest("details:not([open])")
      ? row
      : document.getElementById(teamFilesHeadingId)
  })
  return { ref, id }
}
