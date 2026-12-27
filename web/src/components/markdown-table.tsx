import { cn } from "cn"
import type { Tokens } from "marked"
import { useRef } from "react"

import { MarkdownInline } from "@/components/markdown-inline"
import { useScrollArea } from "@/hooks/use-scroll-area"
import { useText } from "@/i18n/language"
import { inOrder } from "@/in-order"

function Cell({ cell }: { cell: Tokens.TableCell }) {
  const Tag = cell.header ? "th" : "td"
  return (
    <Tag
      className={cn(
        "min-w-20 max-w-80 border px-2 py-1 text-left align-top print:min-w-0 print:max-w-none print:px-1",
        cell.header && "font-medium",
        cell.align === "center" && "text-center",
        cell.align === "right" && "text-right"
      )}
    >
      <MarkdownInline tokens={cell.tokens} />
    </Tag>
  )
}

export function MarkdownTable({ table }: { table: Tokens.Table }) {
  const area = useRef<HTMLDivElement>(null)
  const scrollArea = useScrollArea(area, useText().markdown.table)
  return (
    <div
      ref={area}
      {...scrollArea}
      className="contain-inline-size overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring print:overflow-visible"
    >
      <table className="print:text-xs">
        {table.header.length > 0 && (
          <thead>
            <tr>
              {inOrder(table.header, (cell) => (
                <Cell cell={cell} />
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {inOrder(table.rows, (row) => (
            <tr>
              {inOrder(row, (cell) => (
                <Cell cell={cell} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
