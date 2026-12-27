import { cn } from "cn"
import type { Token } from "marked"
import { memo, useMemo } from "react"

import { MarkdownBlocks } from "@/components/markdown-blocks"
import { kerningFor } from "@/kerning"
import { parseMarkdown } from "@/parse-markdown"

/** Ranks the headings of a long text, and scrolls a wide table instead of breaking its words. */
const documentStyles =
  "[&_[data-depth='3']]:mt-4 [&_[data-depth='4']]:mt-4 [&_[data-depth='1']]:mt-12 [&_[data-depth='2']]:mt-8 [&_[data-depth]:first-child]:mt-0 [&_:is(h2,h3,h4,h5,h6)+[data-depth]]:mt-0 [&_[data-depth='1']]:text-lg [&_[data-depth='1']]:leading-7 [&_[data-depth='2']]:text-base [&_[data-depth='3']]:font-semibold [&_[data-depth='4']]:text-muted-foreground [&_:is(th,td)]:wrap-break-word print:[&_:is(th,td)]:wrap-anywhere print:[&_tr]:break-inside-avoid"

/** Ranks the title, categories and challenges above the headings of their writeups. */
const collectionStyles = cn(
  documentStyles,
  "[&_[data-depth='1']]:font-semibold [&_[data-depth='1']]:text-2xl [&_[data-depth='1']]:leading-8 [&_[data-depth='2']]:border-b [&_[data-depth='2']]:pb-1 [&_[data-depth='2']]:font-semibold [&_[data-depth='2']]:text-xl [&_[data-depth='2']]:leading-7 [&_[data-depth='3']]:text-lg [&_[data-depth='3']]:leading-7 [&_[data-depth='4']]:font-semibold [&_[data-depth='4']]:text-base [&_[data-depth='4']]:text-foreground"
)

const variantStyles = { document: documentStyles, collection: collectionStyles }

export type MarkdownVariant = keyof typeof variantStyles

type LayoutProps = {
  /** A document is a long text with sections of its own, and a collection is one of many documents. */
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
        variant && variantStyles[variant]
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
