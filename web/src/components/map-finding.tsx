import { cn } from "cn"
import { BotIcon, UserIcon } from "lucide-react"
import type { ComponentProps } from "react"
import { Link, useLocation } from "react-router"

import { actorName } from "@/actors"
import type { Claim, Finding } from "@/api"
import { FindingBadge, findingBadgeColor } from "@/components/finding-badge"
import { FindingStatusIcon } from "@/components/finding-status-icon"
import { UntrustedText } from "@/components/untrusted-text"
import { describeVerdict, effectiveVerdict } from "@/findings"
import { useText } from "@/i18n/language"
import type { MapLevel } from "@/map-drawing"
import { visibleText } from "@/visible-text"

export type MapFindingDetails = {
  finding: Finding
  /** The claims that run on it. */
  claims: Claim[]
  isPremiseOverturned: boolean
}

type Props = MapFindingDetails & { level: MapLevel }

/** A finding on the map, which leads to its text in the list. */
export function MapFinding({ level, ...details }: Props) {
  const text = useText()
  const { search, hash, state } = useLocation()
  const { finding, claims } = details
  const { number, title, status } = finding
  const isClosed = status === "closed"
  const name = [
    `#${number} ${visibleText(title)}`,
    text.findingStatuses[status],
    details.isPremiseOverturned && text.findingMap.premiseOverturned,
    claims.length > 0 &&
      text.findingMap.workedOnBy(
        claims.map(({ actor }) => visibleText(actorName(actor)))
      ),
  ]
    .filter(Boolean)
    .join(text.listSeparator)
  const link: ComponentProps<typeof Link> = {
    to: { search, hash: `#${number}` },
    state,
    draggable: false,
    "aria-label": name,
    className: cn(
      "flex size-full overflow-hidden rounded-md border border-input outline-none hover:border-foreground focus-visible:ring-2 focus-visible:ring-ring",
      isClosed && "border-dashed text-muted-foreground",
      hash === `#${number}` && "border-foreground ring-1 ring-foreground",
      level === "card" && "flex-col px-2 py-1.5",
      level === "line" && "items-center gap-1 px-1.5",
      level !== "number" && "bg-background",
      level === "number" && [
        "items-center justify-center gap-1 text-xs tabular-nums",
        findingBadgeColor[status],
      ]
    ),
  }
  return (
    <Link {...link}>
      {level === "card" ? (
        <CardContent {...details} />
      ) : (
        <>
          <span
            className={cn(
              "flex shrink-0 items-center gap-0.5 text-xs tabular-nums",
              level === "line" && status === "confirmed" && "text-solved"
            )}
          >
            <FindingStatusIcon status={status} />
            {number}
          </span>
          {level === "line" && (
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-[13px]",
                isClosed && "line-through"
              )}
            >
              <UntrustedText>{title}</UntrustedText>
            </span>
          )}
          {claims.length > 0 && <WorkerIcon claim={claims[0]} />}
        </>
      )}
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
        className="wrap-anywhere line-clamp-2 h-12 shrink-0 text-[13px] leading-6"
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
          <WorkerIcon claim={claims[0]} />
          <span className="min-w-0 flex-1 truncate">
            <UntrustedText>
              {claims[0].actor.agent?.name ?? claims[0].actor.user.name}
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

function WorkerIcon({ claim }: { claim: Claim }) {
  const Icon = claim.actor.agent ? BotIcon : UserIcon
  return <Icon className="size-3.5 shrink-0" aria-hidden="true" />
}
