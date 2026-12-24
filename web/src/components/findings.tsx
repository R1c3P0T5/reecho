import { useId, useMemo } from "react"

import type { Finding } from "@/api"
import { FindingFilter } from "@/components/finding-filter"
import { FindingItem } from "@/components/finding-item"
import { useFindingFilter } from "@/hooks/use-finding-filter"
import { useFindingKeys } from "@/hooks/use-finding-keys"
import { useSelectedFinding } from "@/hooks/use-selected-finding"
import { useText } from "@/i18n/language"

/** What the team found out about a challenge. */
export function Findings({ findings }: { findings: Finding[] }) {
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
      </header>
      {shown.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {shown.map((finding) => (
            <li key={finding.number} className="min-w-0">
              <FindingItem
                finding={finding}
                findings={findings}
                isSelected={finding.number === selected}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{describeEmpty()}</p>
      )}
    </section>
  )
}
