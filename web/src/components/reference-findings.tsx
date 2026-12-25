import { useState } from "react"

import type { FullChallenge } from "@/api"
import { ReferenceFinding } from "@/components/reference-finding"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { flagPremisesFirst, notClosed, withStatus } from "@/findings"
import { useSelectedFinding } from "@/hooks/use-selected-finding"
import { useText } from "@/i18n/language"

/** What led to the flag first, and the closed ones on request. */
export function ReferenceFindings({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { findings, flags } = challenge
  const selected = useSelectedFinding(findings)
  const [showsClosed, setShowsClosed] = useState(false)
  const closed = withStatus(findings, "closed")
  const shownClosed = showsClosed
    ? closed
    : closed.filter(({ number }) => number === selected)
  return (
    <TitledSection title={text.findings}>
      {findings.length === 0 && (
        <p className="pt-2 text-muted-foreground">{text.noFindings}</p>
      )}
      <ul className="divide-y">
        {[...flagPremisesFirst(notClosed(findings), flags), ...shownClosed].map(
          (finding) => (
            <ReferenceFinding
              key={finding.number}
              finding={finding}
              isSelected={finding.number === selected}
            />
          )
        )}
      </ul>
      {closed.length > 0 && (
        <Button
          variant="ghost"
          aria-expanded={showsClosed}
          className="-ml-2.5 aria-expanded:bg-transparent max-md:min-h-10"
          onClick={() => setShowsClosed(!showsClosed)}
        >
          {showsClosed
            ? text.writeup.hideClosed
            : text.writeup.showClosed(closed.length)}
        </Button>
      )}
    </TitledSection>
  )
}
