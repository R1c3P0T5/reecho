import type { ReactNode } from "react"

import type { Challenge } from "@/api"
import { CardPeople } from "@/components/card-people"
import { TimeSince } from "@/components/time-since"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = {
  challenge: Challenge
  /** Shows the name of the challenge. */
  heading: ReactNode
}

export function ChallengeCard({ challenge, heading }: Props) {
  const text = useText()
  const { category, points, state, state_since, state_note, last_change_at } =
    challenge

  return (
    <article className="wrap-anywhere flex flex-col gap-1 rounded-md border bg-card px-3 py-2 text-[13px] text-muted-foreground leading-5">
      <h3 className="line-clamp-3 pr-7 font-semibold text-foreground text-sm leading-5 max-md:pr-8">
        {heading}
      </h3>
      <p className="flex justify-between gap-2 whitespace-nowrap tabular-nums">
        <span className="flex min-w-0 gap-2">
          {category && (
            <span className="truncate">
              <UntrustedText>{category}</UntrustedText>
            </span>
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
      <CardPeople challenge={challenge} />
    </article>
  )
}
