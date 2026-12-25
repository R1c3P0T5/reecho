import type { ReactNode, Ref } from "react"

import type { BoardChallenge } from "@/api"
import { hasEarlierWork } from "@/claims"
import { CardPeople } from "@/components/card-people"
import { CardSolver } from "@/components/card-solver"
import { CategoryPill } from "@/components/category-pill"
import { EarlierWork } from "@/components/earlier-work"
import { TimeSince } from "@/components/time-since"
import { UnsubmittedFlags } from "@/components/unsubmitted-flags"
import { UntrustedText } from "@/components/untrusted-text"
import { hasFlagToCheck } from "@/flags"
import { useHasUnseenState } from "@/hooks/use-seen-states"
import { useText } from "@/i18n/language"

type Props = {
  challenge: BoardChallenge
  /** Shows the name of the challenge. */
  heading: ReactNode
  categoryRef?: Ref<HTMLSpanElement>
}

export function ChallengeCard({ challenge, heading, categoryRef }: Props) {
  const text = useText()
  const {
    category,
    points,
    state,
    state_since,
    state_note,
    solver,
    last_change_at,
  } = challenge
  const hasUnseenState = useHasUnseenState(challenge.id)

  return (
    <article className="wrap-anywhere flex flex-col gap-1 rounded-md border bg-card px-3 py-2 supporting-text text-muted-foreground leading-5">
      <h3 className="line-clamp-3 font-semibold text-foreground text-sm leading-5">
        {heading}
      </h3>
      <p className="flex justify-between gap-2 whitespace-nowrap tabular-nums">
        <span className="flex min-w-0 gap-2">
          {category && (
            <CategoryPill
              ref={categoryRef}
              category={category}
              className="max-w-40 truncate"
            />
          )}
          {points}
        </span>
        <span className="flex items-center gap-1.5">
          <TimeSince time={last_change_at} phrase={text.ago} />
          {hasUnseenState && (
            <span className="size-2 rounded-full bg-foreground">
              <span className="sr-only">{text.unseenState}</span>
            </span>
          )}
        </span>
      </p>
      {state === "stuck" && (
        <p className="pt-1">
          <TimeSince time={state_since} phrase={text.stuckFor} />
        </p>
      )}
      {state_note && (
        <p className="line-clamp-3 text-pretty text-foreground">
          <UntrustedText>{state_note}</UntrustedText>
        </p>
      )}
      {hasFlagToCheck(challenge) && (
        <UnsubmittedFlags flags={challenge.flags} />
      )}
      {state === "open" && hasEarlierWork(challenge) && (
        <EarlierWork challenge={challenge} />
      )}
      <CardPeople challenge={challenge} />
      {/* A move shown ahead of its answer can still carry the solver. */}
      {state === "solved" && solver && <CardSolver solver={solver} />}
    </article>
  )
}
