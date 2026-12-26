import { PlayIcon } from "lucide-react"
import { useRef } from "react"

import type { Challenge } from "@/api"
import { activeClaims } from "@/claims"
import { ChallengeLink } from "@/components/challenge-link"
import { ClaimActor } from "@/components/claim-actor"
import { StateLabel } from "@/components/state-label"
import { TimeSince } from "@/components/time-since"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { cardHandleId, cardOrHeading } from "@/hooks/use-card-focus"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"
import { useNow } from "@/hooks/use-now"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  challenge: Challenge
  /** Since when it has needed attention. */
  since: number
  /** Takes the focus when someone else claims this one. */
  neighbor?: Challenge
}

export function ChallengeNeedingAttention({
  challenge,
  since,
  neighbor,
}: Props) {
  const text = useText()
  const { start } = useClaimControl()
  const row = useRef<HTMLLIElement>(null)
  const viewer = useViewer()
  const claims = activeClaims(challenge.claims, useNow())
  const isOwnWork = claims.some(
    ({ actor }) => actor.user.id === viewer.id && !actor.client
  )
  useFocusAfterUnmount(row, () => cardOrHeading(neighbor?.id ?? ""))
  return (
    <li
      ref={row}
      className="col-span-full grid grid-cols-subgrid items-center py-2"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <ChallengeLink challenge={challenge} className="self-start" />
        <p className="flex flex-wrap gap-x-3 supporting-text text-muted-foreground">
          <StateLabel state={challenge.state} />
          <span className="wrap-anywhere min-w-0">
            <UntrustedText>{challenge.state_note}</UntrustedText>
          </span>
        </p>
        {claims.length > 0 && (
          <ul
            aria-label={text.workingNow}
            className="flex flex-col items-start gap-1 supporting-text text-muted-foreground"
          >
            {claims.map((claim) => (
              <li key={claim.id}>
                <ClaimActor claim={claim} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <span className="supporting-text justify-self-end">
        <span className="sr-only">{text.dashboard.needingAttentionFor} </span>
        <TimeSince time={new Date(since).toISOString()} phrase={(age) => age} />
      </span>
      {!isOwnWork && (
        <Button
          id={cardHandleId(challenge.id)}
          variant="secondary"
          aria-label={
            text.labelled(text.startWork) + visibleText(challenge.name)
          }
          onClick={() =>
            start(challenge, {
              elementToFocus: () => row.current?.querySelector("a") ?? null,
            })
          }
        >
          <PlayIcon data-icon="inline-start" />
          {text.startWork}
        </Button>
      )}
    </li>
  )
}
