import { cn } from "cn"

import type { Finding, FindingStatus } from "@/api"

/** Opaque, so that lines behind it do not show. */
export const findingBadgeColor: Record<FindingStatus, string> = {
  open: "border border-input bg-background text-foreground",
  confirmed:
    "bg-[color-mix(in_oklab,var(--solved)_18%,var(--background))] text-solved",
  closed: "bg-secondary text-muted-foreground",
}

/** The number of a finding in the color of its status. */
export function FindingBadge({
  finding: { number, status },
}: {
  finding: Finding
}) {
  return (
    <span
      className={cn(
        "flex h-6 min-w-6 shrink-0 items-center justify-center rounded-sm px-1 font-normal text-xs tabular-nums",
        findingBadgeColor[status]
      )}
    >
      <span className="sr-only">#</span>
      {number}
    </span>
  )
}
