import { cn } from "cn"
import { useMemo, useRef } from "react"

import { useScrollArea } from "@/hooks/use-scroll-area"
import { useText } from "@/i18n/language"
import { kerningFor } from "@/kerning"
import { compareTexts, type TextPart } from "@/text-comparison"
import { visibleLines } from "@/visible-text"

type Props = { before: string; after: string }

/** What differs between two texts, with the text around it. */
export function ChangedText({ before, after }: Props) {
  const text = useText()
  const area = useRef<HTMLDivElement>(null)
  const scrollArea = useScrollArea(area, text.changedText)
  const parts = useMemo(
    () => compareTexts(visibleLines(before), visibleLines(after)),
    [before, after]
  )
  return (
    <div
      ref={area}
      {...scrollArea}
      className={cn(
        "wrap-anywhere max-h-96 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring",
        kerningFor(before + after)
      )}
    >
      {parts.map((part, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts have no other identity
        <Part key={index} part={part} />
      ))}
    </div>
  )
}

/** A change of nothing but line breaks has to show. */
const withLineBreaks = (text: string) =>
  /\S/.test(text) ? text : text.replaceAll("\n", "↵\n")

function Part({ part }: { part: TextPart }) {
  const text = useText()
  switch (part.kind) {
    case "removed":
      return (
        <del className="me-0.5 text-muted-foreground">
          <span className="sr-only select-none">{text.removedText} </span>
          {withLineBreaks(part.text)}
        </del>
      )
    case "added":
      return (
        // Forced colors drop the fill.
        <ins className="bg-foreground/12 no-underline forced-colors:underline">
          <span className="sr-only select-none">{text.addedText} </span>
          {withLineBreaks(part.text)}
        </ins>
      )
    case "omitted":
      return (
        <span className="text-muted-foreground">
          <span aria-hidden="true">{part.text}</span>
          <span className="sr-only">{text.unchangedText}</span>
        </span>
      )
    default:
      return part.text
  }
}
