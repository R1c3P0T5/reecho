import { useId, useMemo } from "react"

import type { Finding, FindingDetails } from "@/api"
import { FindingFilter } from "@/components/finding-filter"
import { FindingList } from "@/components/finding-list"
import { NewFinding } from "@/components/new-finding"
import { useFindingFilter } from "@/hooks/use-finding-filter"
import { useFindingKeys } from "@/hooks/use-finding-keys"
import { useSelectedFinding } from "@/hooks/use-selected-finding"
import { useText } from "@/i18n/language"

type Props = {
  findings: Finding[]
  onAdd: (details: FindingDetails) => Promise<Finding>
}

/** What the team found out about a challenge. */
export function Findings({ findings, onAdd }: Props) {
  const text = useText()
  const headingId = useId()
  const { status } = useFindingFilter()
  const selected = useSelectedFinding(findings)
  const shown = useMemo(
    () =>
      findings.filter(
        (finding) =>
          (status ? finding.status === status : finding.status !== "closed") ||
          finding.number === selected
      ),
    [findings, status, selected]
  )
  useFindingKeys(shown, selected)

  function describeEmpty() {
    if (findings.length === 0) return text.noFindings
    if (!status) return text.allFindingsClosed
    return text.noFindingsWith(text.findingStatuses[status])
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <header className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 border-b pb-1">
        <h2 id={headingId} className="font-semibold">
          {text.findings}
        </h2>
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
