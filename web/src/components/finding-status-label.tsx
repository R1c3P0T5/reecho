import { cn } from "cn"
import {
  CircleCheckIcon,
  CircleIcon,
  CircleSlashIcon,
  type LucideIcon,
} from "lucide-react"

import type { FindingStatus } from "@/api"
import { useText } from "@/i18n/language"

const icons: Record<FindingStatus, LucideIcon> = {
  open: CircleIcon,
  confirmed: CircleCheckIcon,
  closed: CircleSlashIcon,
}

export function FindingStatusLabel({ status }: { status: FindingStatus }) {
  const text = useText()
  const Icon = icons[status]
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] leading-5",
        status === "confirmed" ? "text-solved" : "text-muted-foreground"
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {text.findingStatuses[status]}
    </span>
  )
}
