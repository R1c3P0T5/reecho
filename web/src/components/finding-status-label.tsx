import { cn } from "cn"

import type { FindingStatus } from "@/api"
import { FindingStatusIcon } from "@/components/finding-status-icon"
import { useText } from "@/i18n/language"

export function FindingStatusLabel({ status }: { status: FindingStatus }) {
  const text = useText()
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap supporting-text leading-5",
        status === "confirmed" ? "text-solved" : "text-muted-foreground"
      )}
    >
      <FindingStatusIcon status={status} />
      {text.findingStatuses[status]}
    </span>
  )
}
