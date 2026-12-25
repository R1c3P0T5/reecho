import { cn } from "cn"
import { Link, useLocation } from "react-router"

import type { Finding } from "@/api"
import { findingBadgeColor } from "@/components/finding-badge"
import { lineTop, TimeRow } from "@/components/time-row"
import { useTimeScale } from "@/hooks/use-time-scale"
import { useText } from "@/i18n/language"
import { stackMarks } from "@/stack-marks"
import { visibleText } from "@/visible-text"

const size = 24
const gap = 4
const maxLines = 3

/** The findings at the times when they were added, each a link to the finding. */
export function FindingMarks({ findings }: { findings: Finding[] }) {
  const text = useText()
  const { search, state } = useLocation()
  const { x, from, until } = useTimeScale()
  const left = ({ at }: Finding) => Math.max(0, x(Date.parse(at)) - size / 2)
  const visible = findings
    .filter(({ at }) => Date.parse(at) >= from && Date.parse(at) <= until)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  const { stacks, lineCount } = stackMarks(visible, left, size + gap, maxLines)
  return (
    <li>
      <TimeRow label={text.findings} lineCount={lineCount}>
        <ul>
          {stacks.map(({ items, line, left }) => {
            const [first] = items
            const isAlone = items.length === 1
            return (
              <li key={first.number}>
                <Link
                  to={{ search, hash: `#${first.number}` }}
                  state={state}
                  aria-label={
                    isAlone
                      ? [
                          `#${first.number} ${visibleText(first.title)}`,
                          text.findingStatuses[first.status],
                        ].join(text.listSeparator)
                      : text.findingCount(items.length)
                  }
                  className={cn(
                    "absolute flex h-6 min-w-6 items-center justify-center rounded-sm text-xs tabular-nums outline-none hover:outline-2 hover:outline-foreground focus-visible:outline-2 focus-visible:outline-ring",
                    isAlone
                      ? findingBadgeColor[first.status]
                      : "bg-secondary text-foreground"
                  )}
                  style={{ left, top: lineTop(line) }}
                >
                  {isAlone ? first.number : `+${items.length}`}
                </Link>
              </li>
            )
          })}
        </ul>
      </TimeRow>
    </li>
  )
}
