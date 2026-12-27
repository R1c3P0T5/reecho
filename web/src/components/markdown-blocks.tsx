import { cn } from "cn"
import { ChevronRightIcon } from "lucide-react"
import type { Token, Tokens } from "marked"

import { codeLanguageOf } from "@/code-language"
import { CodeBlock } from "@/components/code-block"
import { MarkdownInline } from "@/components/markdown-inline"
import { MarkdownTable } from "@/components/markdown-table"
import { TaskState } from "@/components/task-state"
import { useText } from "@/i18n/language"
import { inOrder } from "@/in-order"
import type { Details } from "@/read-html"
import type { TextToken } from "@/some-token"
import { visibleLines } from "@/visible-text"

type HeadingProps = { heading: Tokens.Heading; headingsBelow: number }

function Heading({ heading, headingsBelow }: HeadingProps) {
  const level = Math.min(6, headingsBelow + heading.depth)
  const Tag = `h${level}` as "h2" | "h3" | "h4" | "h5" | "h6"
  return (
    <Tag
      // A variant of the view can tell the levels of the text apart.
      data-depth={Math.min(4, heading.depth)}
      className={cn(
        "font-semibold leading-6",
        heading.depth === 1 && "text-base",
        heading.depth > 2 && "font-medium"
      )}
    >
      <MarkdownInline tokens={heading.tokens} />
    </Tag>
  )
}

type ListProps = { list: Tokens.List; headingsBelow: number }

function List({ list, headingsBelow }: ListProps) {
  const items = inOrder(list.items, (item) => (
    <li className={cn("[&>*+*]:mt-1", item.task && "list-none")}>
      <MarkdownBlocks tokens={item.tokens} headingsBelow={headingsBelow} />
    </li>
  ))
  if (!list.ordered) {
    return <ul className="list-disc space-y-1 pl-5 in-[li]:mt-1">{items}</ul>
  }
  const start = list.start || 0
  const digits = String(start + list.items.length - 1).length
  return (
    <ol
      start={start}
      // The numbers stand in the padding.
      style={{ paddingLeft: `max(1.75rem, ${digits}ch + 1rem)` }}
      className="list-decimal space-y-1 in-[li]:mt-1"
    >
      {items}
    </ol>
  )
}

type FoldedTextProps = { details: Details; headingsBelow: number }

function FoldedText({ details, headingsBelow }: FoldedTextProps) {
  const text = useText().markdown
  const { summary, tokens } = details
  return (
    <details className="group/details print:details-content:block print:details-content:[content-visibility:visible]">
      <summary className="flex cursor-default list-none items-start gap-1 rounded-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon
          aria-hidden
          className="mt-[0.325em] size-4 shrink-0 group-open/details:rotate-90 print:rotate-90"
        />
        <span className="min-w-0">
          {summary.length > 0 ? (
            <MarkdownInline tokens={summary} />
          ) : (
            text.details
          )}
        </span>
      </summary>
      <div className="mt-2 space-y-3 pl-5">
        <MarkdownBlocks tokens={tokens} headingsBelow={headingsBelow} />
      </div>
    </details>
  )
}

type Props = { tokens: Token[]; headingsBelow: number }

export function MarkdownBlocks({ tokens, headingsBelow }: Props) {
  return inOrder(tokens as TextToken[], (token) => {
    switch (token.type) {
      case "space":
      case "def":
        return null
      case "heading":
        return <Heading heading={token} headingsBelow={headingsBelow} />
      case "paragraph":
        return (
          <p>
            <MarkdownInline tokens={token.tokens} />
          </p>
        )
      case "text":
        return <MarkdownInline tokens={token.tokens ?? [token]} />
      case "code":
        return (
          <CodeBlock code={token.text} language={codeLanguageOf(token.lang)} />
        )
      case "blockquote":
        return (
          <blockquote className="space-y-3 pl-5 text-muted-foreground">
            <MarkdownBlocks
              tokens={token.tokens}
              headingsBelow={headingsBelow}
            />
          </blockquote>
        )
      case "list":
        return <List list={token} headingsBelow={headingsBelow} />
      case "table":
        return <MarkdownTable table={token} />
      case "hr":
        return <hr />
      case "details":
        return <FoldedText details={token} headingsBelow={headingsBelow} />
      case "checkbox":
        return <TaskState done={token.checked} />
      default:
        return <p>{visibleLines(token.raw.trimEnd())}</p>
    }
  })
}
