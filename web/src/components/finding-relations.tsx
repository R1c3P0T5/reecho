import { Fragment } from "react"

import type { Finding } from "@/api"
import { FindingLink } from "@/components/finding-link"
import { followersOf } from "@/findings"
import { useText } from "@/i18n/language"

type Props = { finding: Finding; findings: Finding[] }

/** Links to what a finding builds on, and to what builds on it. */
export function FindingRelations({ finding, findings }: Props) {
  const text = useText()
  const bases = findings.filter(({ number }) =>
    finding.based_on.includes(number)
  )
  const followers = followersOf(finding, findings)
  return (
    <>
      {bases.length > 0 && (
        <span>
          {text.basedOn}
          {bases.map(({ number, overturned }, index) => (
            <Fragment key={number}>
              {index > 0 && text.listSeparator}
              <FindingLink number={number} />
              {overturned && (
                <strong className="font-medium text-foreground">
                  {" "}
                  {text.basisOverturned}
                </strong>
              )}
            </Fragment>
          ))}
        </span>
      )}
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
