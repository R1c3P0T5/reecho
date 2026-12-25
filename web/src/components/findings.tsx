import { type ReactNode, useMemo } from "react"

import type { Finding, FindingDetails } from "@/api"
import { FindingFilter } from "@/components/finding-filter"
import { FindingList } from "@/components/finding-list"
import { NewFinding } from "@/components/new-finding"
import { findingsHeadingId } from "@/findings"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useFindingFilter } from "@/hooks/use-finding-filter"
import { useFindingKeys } from "@/hooks/use-finding-keys"
import { useSelectedFinding } from "@/hooks/use-selected-finding"
import { useText } from "@/i18n/language"

type Props = {
  findings: Finding[]
  viewChoice: ReactNode
  onAdd: (details: FindingDetails) => Promise<Finding>
}

/** What the team found out about a challenge. */
export function Findings({ findings, viewChoice, onAdd }: Props) {
  const text = useText()
  const { status } = useFindingFilter()
  const { openCommentForms, judgedNumber } = useFindingControl()
  const selected = useSelectedFinding(findings)
  // One that the user is busy with stays, whatever others make of it.
  const shown = useMemo(
    () =>
      findings.filter(
        (finding) =>
          (status ? finding.status === status : finding.status !== "closed") ||
          [selected, judgedNumber].includes(finding.number) ||
          openCommentForms.includes(finding.number)
      ),
    [findings, status, selected, judgedNumber, openCommentForms]
  )
  useFindingKeys(shown, selected)

  function describeEmpty() {
    if (findings.length === 0) return text.noFindings
    if (!status) return text.allFindingsClosed
    return text.noFindingsWith(text.findingStatuses[status])
  }

  return (
    <section
      aria-labelledby={findingsHeadingId}
      className="flex flex-col gap-4"
    >
      <header className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id={findingsHeadingId} tabIndex={-1} className="sr-only">
          {text.findings}
        </h2>
        {viewChoice}
        {findings.length > 0 && <FindingFilter findings={findings} />}
        <div className="ml-auto">
          <NewFinding findings={findings} onAdd={onAdd} />
        </div>
      </header>
      {shown.length > 0 ? (
        <FindingList shown={shown} findings={findings} selected={selected} />
      ) : (
        <p className="text-muted-foreground">{describeEmpty()}</p>
      )}
    </section>
  )
}
