import { cn } from "cn"
import {
  CircleCheckIcon,
  CircleSlashIcon,
  FlagIcon,
  type LucideIcon,
} from "lucide-react"

import type { FlagStatus } from "@/api"
import { useText } from "@/i18n/language"

const icons: Record<FlagStatus, LucideIcon> = {
  unsubmitted: FlagIcon,
  accepted: CircleCheckIcon,
  rejected: CircleSlashIcon,
}

const colors: Record<FlagStatus, string> = {
  unsubmitted: "text-review",
  accepted: "text-solved",
  rejected: "text-muted-foreground",
}

export function FlagStatusLabel({ status }: { status: FlagStatus }) {
  const text = useText()
  const Icon = icons[status]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap font-medium",
        colors[status]
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {text.flagStatuses[status]}
    </span>
  )
}
