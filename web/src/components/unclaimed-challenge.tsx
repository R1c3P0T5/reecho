import { useRef } from "react"

import type { Challenge } from "@/api"
import { ChallengeLink } from "@/components/challenge-link"
import { StateLabel } from "@/components/state-label"
import { TimeSince } from "@/components/time-since"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { cardHandleId, cardOrHeading } from "@/hooks/use-card-focus"
import { useClaimControl } from "@/hooks/use-claim-control"
import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  challenge: Challenge
  /** When the last claim ended. */
  since: number
  /** Takes the focus when someone else claims this one. */
  neighbor?: Challenge
}

export function UnclaimedChallenge({ challenge, since, neighbor }: Props) {
  const text = useText()
  const { openClaimDialog } = useClaimControl()
  const row = useRef<HTMLLIElement>(null)
  useFocusAfterUnmount(row, () => cardOrHeading(neighbor?.id ?? ""))
  return (
    <li ref={row} className="flex items-center gap-4 py-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <ChallengeLink challenge={challenge} className="self-start" />
        <p className="flex flex-wrap gap-x-3 text-[13px] text-muted-foreground">
          <StateLabel state={challenge.state} />
          <span className="wrap-anywhere min-w-0">
            <UntrustedText>{challenge.state_note}</UntrustedText>
          </span>
        </p>
      </div>
      <span className="shrink-0 text-[13px]">
        <span className="sr-only">{text.dashboard.unclaimedFor} </span>
        <TimeSince time={new Date(since).toISOString()} phrase={(age) => age} />
      </span>
      <Button
        id={cardHandleId(challenge.id)}
        variant="outline"
        className="border-input"
        aria-label={text.labelled(text.startWork) + visibleText(challenge.name)}
        onClick={() =>
          openClaimDialog(challenge, {
            elementToFocus: () => cardOrHeading(challenge.id),
          })
        }
      >
        {text.startWork}
      </Button>
    </li>
  )
}
