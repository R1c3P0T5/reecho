import { actorName } from "@/actors"
import type { MapFindingDetails } from "@/components/map-finding"
import { TimeLeft } from "@/components/time-left"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { UntrustedText } from "@/components/untrusted-text"
import { describeVerdict, effectiveVerdict } from "@/findings"
import { useText } from "@/i18n/language"
import type { Box } from "@/map-layout"

type Props = MapFindingDetails & {
  /** Where its node is on the map. */
  box: Box
  /** The user pressed Escape. */
  onDismiss: () => void
}

/** Tells in full what a node of the map cuts off or leaves out. */
export function MapTooltip({ box, onDismiss, ...details }: Props) {
  return (
    <Tooltip
      open
      onOpenChange={(_, { reason }) => reason === "escape-key" && onDismiss()}
    >
      {/* One trigger lies over the node in question. A trigger for each of many nodes is slow. */}
      <TooltipTrigger
        render={<span />}
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={{
          left: box.x,
          top: box.y,
          width: box.width,
          height: box.height,
        }}
      />
      {/* Without a gap, the pointer can move onto it. */}
      <TooltipContent sideOffset={0}>
        <Description {...details} />
      </TooltipContent>
    </Tooltip>
  )
}

function Description({
  finding: { number, title, status, verdicts },
  claims,
  isPremiseOverturned,
}: MapFindingDetails) {
  const text = useText()
  const verdict = status === "closed" ? effectiveVerdict(verdicts) : undefined
  return (
    <div className="wrap-anywhere flex min-w-0 flex-col gap-1">
      <p className="font-medium">
        #{number} <UntrustedText>{title}</UntrustedText>
      </p>
      <p>
        {verdict
          ? describeVerdict(verdict, undefined, text)
          : text.findingStatuses[status]}
        {isPremiseOverturned &&
          text.listSeparator + text.findingMap.premiseOverturned}
      </p>
      {claims.map((claim) => (
        <p key={claim.id} className="flex justify-between gap-3">
          <UntrustedText>{actorName(claim.actor)}</UntrustedText>
          <TimeLeft claim={claim} />
        </p>
      ))}
    </div>
  )
}
