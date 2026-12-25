import { cn } from "cn"
import { useRef } from "react"

import { changedLines } from "@/changed-lines"
import { useScrollArea } from "@/hooks/use-scroll-area"
import { useText } from "@/i18n/language"
import { kerningFor } from "@/kerning"
import { visibleLines } from "@/visible-text"

type Props = { before: string; after: string }

/** The lines that differ between two texts. */
export function ChangedText({ before, after }: Props) {
  const text = useText()
  const area = useRef<HTMLDivElement>(null)
  const scrollArea = useScrollArea(area, text.changedText)
  const { removed, added } = changedLines(before, after)
  return (
    <div
      ref={area}
      {...scrollArea}
      className={cn(
        "wrap-anywhere max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/50 px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring",
        kerningFor(before + after)
      )}
    >
      {removed.length > 0 && (
        <>
          <p className="text-muted-foreground">{text.removedLines}</p>
          <del className="block">{visibleLines(removed.join("\n"))}</del>
        </>
      )}
      {added.length > 0 && (
        <>
          <p className="text-muted-foreground">{text.addedLines}</p>
          <ins className="block no-underline">
            {visibleLines(added.join("\n"))}
          </ins>
        </>
      )}
    </div>
  )
}
