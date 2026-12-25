import type { ReactNode, Ref } from "react"

import type { BoardChallenge } from "@/api"
import { hasEarlierWork } from "@/claims"
import { CardPeople } from "@/components/card-people"
import { CategoryPill } from "@/components/category-pill"
import { EarlierWork } from "@/components/earlier-work"
import { TimeSince } from "@/components/time-since"
import { UnsubmittedFlags } from "@/components/unsubmitted-flags"
import { UntrustedText } from "@/components/untrusted-text"
import { hasFlagToCheck } from "@/flags"
import { useText } from "@/i18n/language"

type Props = {
  challenge: BoardChallenge
  /** Shows the name of the challenge. */
  heading: ReactNode
  categoryRef?: Ref<HTMLSpanElement>
}

export function ChallengeCard({ challenge, heading, categoryRef }: Props) {
  const text = useText()
  const { category, points, state, state_since, state_note, last_change_at } =
    challenge

  return (
    <article className="wrap-anywhere flex flex-col gap-1 rounded-md border bg-card px-3 py-2 supporting-text text-muted-foreground leading-5">
      <h3 className="line-clamp-3 pr-7 font-semibold text-foreground text-sm leading-5 max-md:pr-8">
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
        <TimeSince time={last_change_at} phrase={text.ago} />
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
    </article>
  )
}
