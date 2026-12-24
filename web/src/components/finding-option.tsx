import type { Finding } from "@/api"
import { FindingStatusLabel } from "@/components/finding-status-label"
import { ComboboxItem } from "@/components/ui/combobox"
import { UntrustedText } from "@/components/untrusted-text"

export function FindingOption({ finding }: { finding: Finding }) {
  const { number, title, status } = finding
  return (
    <ComboboxItem value={number} className="items-start max-md:min-h-10">
      <span className="wrap-anywhere min-w-0 flex-1">
        <span className="text-muted-foreground tabular-nums">#{number}</span>{" "}
        <UntrustedText>{title}</UntrustedText>
      </span>
      <FindingStatusLabel status={status} />
    </ComboboxItem>
  )
}
