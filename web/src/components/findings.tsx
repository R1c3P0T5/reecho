import { type ReactNode, useMemo } from "react"

import type { Finding } from "@/api"
import { FindingFilter } from "@/components/finding-filter"
import { FindingList } from "@/components/finding-list"
import { FindingViewHeader } from "@/components/finding-view-header"
import { findingsHeadingId } from "@/findings"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useFindingFilter } from "@/hooks/use-finding-filter"
import { useFindingKeys } from "@/hooks/use-finding-keys"
import { useSelectedFinding } from "@/hooks/use-selected-finding"
import { useText } from "@/i18n/language"

type Props = {
  findings: Finding[]
  viewChoice: ReactNode
  /** Goes to the end of the header. */
  newFinding: ReactNode
}

/** What the team found out about a challenge. */
export function Findings({ findings, viewChoice, newFinding }: Props) {
  const text = useText()
  const { status } = useFindingFilter()
  const { openCommentForms, judgedNumber, menuFinding, edited, questions } =
    useFindingControl()
  const selected = useSelectedFinding(findings)
  // One that the user is busy with stays, whatever others make of it.
  const shown = useMemo(
    () =>
      findings.filter(
        (finding) =>
          (status ? finding.status === status : finding.status !== "closed") ||
          [selected, judgedNumber, menuFinding].includes(finding.number) ||
          openCommentForms.includes(finding.number) ||
          edited.has(finding.number) ||
          questions.has(finding.number)
      ),
    [
      findings,
      status,
      selected,
      judgedNumber,
      menuFinding,
      openCommentForms,
      edited,
      questions,
    ]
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
      <h2 id={findingsHeadingId} tabIndex={-1} className="sr-only">
        {text.findings}
      </h2>
      <FindingViewHeader viewChoice={viewChoice} newFinding={newFinding} />
      <div className="flex min-w-0 flex-col gap-3">
        {findings.length > 0 && <FindingFilter findings={findings} />}
        {shown.length > 0 ? (
          <FindingList shown={shown} findings={findings} selected={selected} />
        ) : (
          <p className="text-muted-foreground">{describeEmpty()}</p>
        )}
      </div>
    </section>
  )
}
