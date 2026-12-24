import type { Finding } from "@/api"
import { FindingBadge } from "@/components/finding-badge"
import { FindingStatusLabel } from "@/components/finding-status-label"
import { UntrustedText } from "@/components/untrusted-text"

export function FindingTitle({ finding }: { finding: Finding }) {
  const { title, status } = finding
  return (
    <header className="flex items-start gap-3">
      <FindingBadge finding={finding} />
      <h3 className="wrap-anywhere min-w-0 flex-1 text-pretty font-semibold leading-6">
        <UntrustedText>{title}</UntrustedText>
      </h3>
      <span className="flex h-6 items-center">
        <FindingStatusLabel status={status} />
      </span>
    </header>
  )
}
