import { useMemo } from "react"

import type { Finding } from "@/api"
import { FindingItem } from "@/components/finding-item"
import { RelatedFindings } from "@/components/related-findings"
import { followersOf, withStatus } from "@/findings"

type Props = {
  /** The findings to list. */
  shown: Finding[]
  /** Every finding of the challenge. */
  findings: Finding[]
  selected?: number
}

export function FindingList({ shown, findings, selected }: Props) {
  const relations = useMemo(
    () =>
      shown.flatMap((finding) =>
        followersOf(finding, shown).map((follower) => ({
          from: finding.number,
          to: follower.number,
        }))
      ),
    [shown]
  )
  const closed = new Set(
    withStatus(shown, "closed").map(({ number }) => number)
  )

  return (
    <RelatedFindings relations={relations} selected={selected} closed={closed}>
      <ul className="flex flex-col gap-3">
        {shown.map((finding) => (
          <li
            key={finding.number}
            data-number={finding.number}
            className="min-w-0"
          >
            <FindingItem
              finding={finding}
              findings={findings}
              isSelected={finding.number === selected}
            />
          </li>
        ))}
      </ul>
    </RelatedFindings>
  )
}
