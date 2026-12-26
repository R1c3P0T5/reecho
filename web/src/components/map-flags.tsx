import { Link, useLocation } from "react-router"

import { actorName } from "@/actors"
import type { Flag, FlagStatus } from "@/api"
import { FlagStatusLabel } from "@/components/flag-status-label"
import { UntrustedText } from "@/components/untrusted-text"
import { flagsHeadingId } from "@/flags"
import { useText } from "@/i18n/language"

type Props = { status: FlagStatus; flags: Flag[] }

/** Flags at the end of a line, without their text, which the list of flags has. */
export function MapFlags({ status, flags }: Props) {
  const text = useText()
  const { search, state } = useLocation()
  const count = flags.length
  return (
    <Link
      to={{ search, hash: `#${flagsHeadingId}` }}
      state={state}
      draggable={false}
      aria-label={text.findingMap.flags(count, text.flagStatuses[status])}
      className="flex size-full flex-col gap-1 overflow-hidden rounded-md border border-line bg-card dark:bg-background px-2 py-1.5 text-xs outline-none hover:border-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <FlagStatusLabel status={status} />
      {count > 1 && <span className="tabular-nums">×{count}</span>}
      {count === 1 && (
        <span className="truncate text-muted-foreground">
          <UntrustedText>{actorName(flags[0].actor)}</UntrustedText>
        </span>
      )}
    </Link>
  )
}
