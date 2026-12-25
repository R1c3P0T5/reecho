import { cn } from "cn"
import { Link, useLocation } from "react-router"

import type { Finding } from "@/api"
import { findingBadgeColor } from "@/components/finding-badge"
import { lineTop, TimeRow } from "@/components/time-row"
import { useTimeScale } from "@/hooks/use-time-scale"
import { useText } from "@/i18n/language"
import { packLines } from "@/pack-lines"
import { visibleText } from "@/visible-text"

const size = 24
const gap = 4

/** The findings at the times when they were added, each a link to the finding. */
export function FindingMarks({ findings }: { findings: Finding[] }) {
  const text = useText()
  const { search, state } = useLocation()
  const { x, from, until } = useTimeScale()
  const left = ({ at }: Finding) => Math.max(0, x(Date.parse(at)) - size / 2)
  const visible = findings.filter(
    ({ at }) => Date.parse(at) >= from && Date.parse(at) <= until
  )
  const { placed, lineCount } = packLines(visible, (finding) => [
    left(finding),
    left(finding) + size + gap,
  ])
  return (
    <li>
      <TimeRow label={text.findings} lineCount={lineCount}>
        <ul>
          {placed.map(({ item, line }) => (
            <li key={item.number}>
              <Link
                to={{ search, hash: `#${item.number}` }}
                state={state}
                aria-label={[
                  `#${item.number} ${visibleText(item.title)}`,
                  text.findingStatuses[item.status],
                ].join(text.listSeparator)}
                className={cn(
                  "absolute flex size-6 items-center justify-center rounded-sm text-xs tabular-nums outline-none hover:outline-2 hover:outline-foreground focus-visible:outline-2 focus-visible:outline-ring",
                  findingBadgeColor[item.status]
                )}
                style={{ left: left(item), top: lineTop(line) }}
              >
                {item.number}
              </Link>
            </li>
          ))}
        </ul>
      </TimeRow>
    </li>
  )
}
