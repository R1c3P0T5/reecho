import type { CodeKind, ColoredRange } from "@/highlight"
import { visibleLines } from "@/visible-text"

const colors: Record<CodeKind, string> = {
  comment: "text-code-comment",
  string: "text-code-string",
  keyword: "text-code-keyword",
  constant: "text-code-constant",
  function: "text-code-function",
  deleted: "text-code-deleted",
}

type Props = { code: string; ranges?: ColoredRange[] }

export function HighlightedCode({ code, ranges = [] }: Props) {
  let shown = 0
  const parts = ranges.flatMap(({ start, end, kind }) => {
    const plain = visibleLines(code.slice(shown, start))
    shown = end
    return [
      plain,
      <span key={start} className={colors[kind]}>
        {visibleLines(code.slice(start, end))}
      </span>,
    ]
  })
  return [...parts, visibleLines(code.slice(shown))]
}
