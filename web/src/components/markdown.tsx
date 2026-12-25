import { cn } from "cn"
import type { Token } from "marked"
import { memo, useMemo } from "react"

import { MarkdownBlocks } from "@/components/markdown-blocks"
import { kerningFor } from "@/kerning"
import { parseMarkdown } from "@/parse-markdown"

/** Ranks the headings of a long text, and scrolls a wide table instead of breaking its words. */
const documentStyles =
  "[&_[data-depth='3']]:mt-4 [&_[data-depth='4']]:mt-4 [&_[data-depth='1']]:mt-12 [&_[data-depth='2']]:mt-8 [&_[data-depth]:first-child]:mt-0 [&_:is(h2,h3,h4,h5,h6)+[data-depth]]:mt-0 [&_[data-depth='1']]:text-lg [&_[data-depth='1']]:leading-7 [&_[data-depth='2']]:text-base [&_[data-depth='3']]:font-semibold [&_[data-depth='4']]:text-muted-foreground [&_:is(th,td)]:wrap-break-word"

export type MarkdownVariant = "document"

type LayoutProps = {
  /** A document is a long text with sections of its own. */
  variant?: MarkdownVariant
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
}

type MarkdownTextProps = LayoutProps & { source: string; tokens: Token[] }

/** Skips the live updates of a page, which seldom change the text. */
export const MarkdownText = memo(function MarkdownText({
  source,
  tokens,
  headingsBelow,
  variant,
}: MarkdownTextProps) {
  return (
    <div
      // Another text starts over: none of its code has been copied.
      key={source}
      className={cn(
        "wrap-anywhere min-w-0 space-y-3 whitespace-pre-line text-pretty leading-[1.65]",
        kerningFor(source),
        variant === "document" && documentStyles
      )}
    >
      <MarkdownBlocks tokens={tokens} headingsBelow={headingsBelow} />
    </div>
  )
})

type Props = LayoutProps & {
  children: string
  /** Reads the text. It must be the same function on every render. */
  parse?: (text: string) => Token[]
}

export function Markdown({
  children,
  parse = parseMarkdown,
  ...layout
}: Props) {
  const tokens = useMemo(() => parse(children), [parse, children])
  return <MarkdownText source={children} tokens={tokens} {...layout} />
}
