import { Fragment } from "react"

import type { Finding } from "@/api"
import { FindingBases } from "@/components/finding-bases"
import { FindingLink } from "@/components/finding-link"
import { followersOf } from "@/findings"
import { useText } from "@/i18n/language"

type Props = { finding: Finding; findings: Finding[] }

/** Links to what a finding builds on, and to what builds on it. */
export function FindingRelations({ finding, findings }: Props) {
  const text = useText()
  const followers = followersOf(finding, findings)
  return (
    <>
      <FindingBases numbers={finding.based_on} findings={findings} />
      {followers.length > 0 && (
        <span>
          {text.ledTo}
          {followers.map(({ number }, index) => (
            <Fragment key={number}>
              {index > 0 && text.listSeparator}
              <FindingLink number={number} />
            </Fragment>
          ))}
        </span>
      )}
    </>
  )
}
