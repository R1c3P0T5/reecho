import { useMemo } from "react"

import { MarkdownBlocks } from "@/components/markdown-blocks"
import { parseMarkdown } from "@/parse-markdown"

type Props = {
  children: string
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
}

export function Markdown({ children, headingsBelow }: Props) {
  const tokens = useMemo(() => parseMarkdown(children), [children])
  return (
    <div
      // Another text starts over: none of its code has been copied.
      key={children}
      className="wrap-anywhere min-w-0 space-y-3 whitespace-pre-line text-pretty leading-[1.65]"
    >
      <MarkdownBlocks tokens={tokens} headingsBelow={headingsBelow} />
    </div>
  )
}
