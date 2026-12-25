import { Fragment } from "react"

import type { Finding } from "@/api"
import { FindingLink } from "@/components/finding-link"
import { useText } from "@/i18n/language"

type Props = {
  /** Those that something builds on. */
  numbers: number[]
  findings: Finding[]
}

/** Links to the findings that something builds on, and marks the overturned ones. */
export function FindingBases({ numbers, findings }: Props) {
  const text = useText()
  const bases = findings.filter(({ number }) => numbers.includes(number))
  if (bases.length === 0) return null
  return (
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
  )
}
