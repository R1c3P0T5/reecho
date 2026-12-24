import type { Finding } from "@/api"
import { FindingBadge } from "@/components/finding-badge"
import { FindingStatusLabel } from "@/components/finding-status-label"
import { UntrustedText } from "@/components/untrusted-text"
import { findingTitleId } from "@/findings"

export function FindingTitle({ finding }: { finding: Finding }) {
  const { number, title, status } = finding
  return (
    <header className="flex items-start gap-3">
      <FindingBadge finding={finding} />
      <h3
        id={findingTitleId(number)}
        tabIndex={-1}
        className="wrap-anywhere min-w-0 flex-1 text-pretty rounded-sm font-semibold leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <UntrustedText>{title}</UntrustedText>
      </h3>
      <span className="flex h-6 items-center">
        <FindingStatusLabel status={status} />
      </span>
    </header>
  )
}
