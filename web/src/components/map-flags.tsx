import { cn } from "cn"
import { FlagIcon } from "lucide-react"
import { Link, useLocation } from "react-router"

import { actorName } from "@/actors"
import type { Flag, FlagStatus } from "@/api"
import { FlagStatusLabel } from "@/components/flag-status-label"
import { UntrustedText } from "@/components/untrusted-text"
import { flagsHeadingId } from "@/flags"
import { useText } from "@/i18n/language"
import type { MapLevel } from "@/map-drawing"

const colors: Record<FlagStatus, string> = {
  unsubmitted: "text-review",
  accepted: "text-solved",
  rejected: "text-muted-foreground",
}

type Props = { status: FlagStatus; flags: Flag[]; level: MapLevel }

/** Flags at the end of a line, without their text, which the list of flags has. */
export function MapFlags({ status, flags, level }: Props) {
  const text = useText()
  const { search, state } = useLocation()
  const count = flags.length
  return (
    <Link
      to={{ search, hash: `#${flagsHeadingId}` }}
      state={state}
      draggable={false}
      aria-label={text.findingMap.flags(count, text.flagStatuses[status])}
      className={cn(
        "flex size-full overflow-hidden rounded-md border border-input bg-background text-xs outline-none hover:border-foreground focus-visible:ring-2 focus-visible:ring-ring",
        level === "card" && "flex-col gap-1 px-2 py-1.5",
        level === "line" && "items-center justify-between gap-1 px-1.5",
        level === "number" && "items-center justify-center gap-1"
      )}
    >
      {level === "number" ? (
        <span
          className={cn("flex items-center gap-1 tabular-nums", colors[status])}
        >
          <FlagIcon className="size-3.5" aria-hidden="true" />
          {count}
        </span>
      ) : (
        <FlagStatusLabel status={status} />
      )}
      {level !== "number" && count > 1 && (
        <span className="tabular-nums">×{count}</span>
      )}
      {level === "card" && count === 1 && (
        <span className="truncate text-muted-foreground">
          <UntrustedText>{actorName(flags[0].actor)}</UntrustedText>
        </span>
      )}
    </Link>
  )
}
