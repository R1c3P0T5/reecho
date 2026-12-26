import { cn } from "cn"
import { Link, useLocation } from "react-router"

import { actorName } from "@/actors"
import type { Claim, Finding } from "@/api"
import { ActorAvatar } from "@/components/actor-avatar"
import { FindingBadge } from "@/components/finding-badge"
import { FindingStatusIcon } from "@/components/finding-status-icon"
import { UntrustedText } from "@/components/untrusted-text"
import { describeVerdict, effectiveVerdict } from "@/findings"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

export type MapFindingDetails = {
  finding: Finding
  /** The claims that run on it. */
  claims: Claim[]
  isPremiseOverturned: boolean
}

/** A finding on the map, which leads to its text in the list. */
export function MapFinding(details: MapFindingDetails) {
  const text = useText()
  const { search, state } = useLocation()
  const { finding, claims } = details
  const { number, title, status } = finding
  const isClosed = status === "closed"
  const name = [
    `#${number} ${visibleText(title)}`,
    text.findingStatuses[status],
    finding.based_on.length > 0 &&
      text.basedOn +
        finding.based_on.map((base) => `#${base}`).join(text.listSeparator),
    details.isPremiseOverturned && text.findingMap.premiseOverturned,
    claims.length > 0 &&
      text.findingMap.workedOnBy(
        claims.map(({ actor }) => visibleText(actorName(actor)))
      ),
  ]
    .filter(Boolean)
    .join(text.listSeparator)
  return (
    <Link
      to={{ search, hash: `#${number}` }}
      state={state}
      draggable={false}
      aria-label={name}
      className={cn(
        "flex size-full flex-col overflow-hidden rounded-md border border-line bg-card dark:bg-background px-2 py-1.5 outline-none hover:border-foreground focus-visible:ring-2 focus-visible:ring-ring",
        isClosed && "border-dashed text-muted-foreground"
      )}
    >
      <CardContent {...details} />
    </Link>
  )
}

function CardContent({
  finding,
  claims,
  isPremiseOverturned,
}: MapFindingDetails) {
  const text = useText()
  const { status, title, verdicts } = finding
  const isClosed = status === "closed"
  const verdict = isClosed ? effectiveVerdict(verdicts) : undefined
  return (
    <>
      {/* The map asks it whether the title is cut. */}
      <span
        data-title
        className="wrap-anywhere line-clamp-2 h-12 shrink-0 supporting-text leading-6"
      >
        <span className="mr-1.5 inline-flex align-top">
          <FindingBadge finding={finding} />
        </span>
        <span className={cn(isClosed && "line-through")}>
          <UntrustedText>{title}</UntrustedText>
        </span>
      </span>
      <span
        className={cn(
          "mt-1 flex items-center gap-1 text-xs leading-4",
          status === "confirmed" ? "text-solved" : "text-muted-foreground"
        )}
      >
        <FindingStatusIcon status={status} />
        {isPremiseOverturned ? (
          <strong className="truncate font-medium text-foreground">
            {text.findingMap.premiseOverturned}
          </strong>
        ) : (
          <span className="truncate">
            {verdict
              ? describeVerdict(verdict, undefined, text)
              : text.findingStatuses[status]}
          </span>
        )}
      </span>
      {claims.length > 0 && (
        <span className="mt-1 flex items-center gap-1 border-t pt-1 text-xs leading-4">
          <ActorAvatar actor={claims[0].actor} />
          <span className="min-w-0 flex-1 truncate">
            <UntrustedText>
              {claims[0].actor.client?.name ?? claims[0].actor.user.name}
            </UntrustedText>
          </span>
          {claims.length > 1 && (
            <span className="shrink-0 tabular-nums">+{claims.length - 1}</span>
          )}
        </span>
      )}
    </>
  )
}
