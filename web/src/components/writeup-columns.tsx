import { cn } from "cn"

import { useText } from "@/i18n/language"
import { writeupColumns } from "@/writeup-grid"

/** Names the columns where the rows have them. Each value also names itself to a screen reader. */
export function WriteupColumns() {
  const text = useText().writeup.list.columns
  return (
    <div
      aria-hidden="true"
      className={cn(
        "supporting-text -mb-4 hidden px-2 text-muted-foreground @4xl:grid",
        writeupColumns
      )}
    >
      <span>{text.category}</span>
      <span>{text.challenge}</span>
      <span className="text-right">{text.points}</span>
      <span>{text.writer}</span>
      <span>{text.lastEdit}</span>
    </div>
  )
}
