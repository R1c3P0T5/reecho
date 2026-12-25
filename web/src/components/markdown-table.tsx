import { cn } from "cn"
import type { Tokens } from "marked"

import { MarkdownInline } from "@/components/markdown-inline"
import { inOrder } from "@/in-order"

function Cell({ cell }: { cell: Tokens.TableCell }) {
  const Tag = cell.header ? "th" : "td"
  return (
    <Tag
      className={cn(
        "min-w-20 max-w-80 border px-2 py-1 text-left align-top",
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
  return (
    <div
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
      tabIndex={0}
      className="contain-inline-size overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table>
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
