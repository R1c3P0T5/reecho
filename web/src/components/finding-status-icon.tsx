import { cn } from "cn"
import {
  CircleCheckIcon,
  CircleIcon,
  CircleSlashIcon,
  type LucideIcon,
} from "lucide-react"

import type { FindingStatus } from "@/api"

const icons: Record<FindingStatus, LucideIcon> = {
  open: CircleIcon,
  confirmed: CircleCheckIcon,
  closed: CircleSlashIcon,
}

/** Goes with the name of the status, which the icon alone does not tell. */
export function FindingStatusIcon({ status }: { status: FindingStatus }) {
  const Icon = icons[status]
  return (
    <Icon
      className={cn(
        "size-3.5 shrink-0",
        status === "confirmed" && "text-solved"
      )}
      aria-hidden="true"
    />
  )
}
