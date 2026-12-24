import { cn } from "cn"
import { memo, useMemo } from "react"

import { MarkdownBlocks } from "@/components/markdown-blocks"
import { kerningFor } from "@/kerning"
import { parseMarkdown } from "@/parse-markdown"

type Props = {
  children: string
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
}

/** Skips the live updates of a page, which seldom change the text. */
export const Markdown = memo(function Markdown({
  children,
  headingsBelow,
}: Props) {
  const tokens = useMemo(() => parseMarkdown(children), [children])
  return (
    <div
      // Another text starts over: none of its code has been copied.
      key={children}
      className={cn(
        "wrap-anywhere min-w-0 space-y-3 whitespace-pre-line text-pretty leading-[1.65]",
        kerningFor(children)
      )}
    >
      <MarkdownBlocks tokens={tokens} headingsBelow={headingsBelow} />
    </div>
  )
})
