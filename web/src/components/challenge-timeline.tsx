import { type ReactNode, useId, useState } from "react"

import type { BoardCompetition, Claim, FullChallenge } from "@/api"
import { claimsByMember } from "@/claims"
import { nowOrEnd } from "@/competition-phase"
import { FindingMarks } from "@/components/finding-marks"
import { MemberRows } from "@/components/member-rows"
import { TimeRange } from "@/components/time-range"
import { TimeRows } from "@/components/time-rows"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"
import { type TimedClaim, timesOfClaim } from "@/timed-claim"

type Props = {
  competition: BoardCompetition
  challenge: FullChallenge
  /** Names the section, beside the range. */
  heading: ReactNode
}

/** When members and their agents worked on a challenge, and when its findings came. */
export function ChallengeTimeline({ competition, challenge, heading }: Props) {
  const text = useText()
  const headingId = useId()
  const [hours, setHours] = useState(Number.POSITIVE_INFINITY)
  const clock = useNow()
  const { claims, findings, state } = challenge
  const starts = [
    ...claims.map(({ started_at }) => Date.parse(started_at)),
    ...findings.map(({ at }) => Date.parse(at)),
  ]
  // The clock can lag behind what just happened.
  const now = Math.max(clock, ...starts)
  const present = nowOrEnd(competition, now)

  const timedClaim = (claim: Claim): TimedClaim => ({
    ...timesOfClaim(claim, now),
    claim,
    state,
    title: claim.note,
    details: claim.result ? [text.resultWas(claim.result)] : [],
  })
  const ends = claims.map((claim) => timedClaim(claim).end)

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-2"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={headingId} className="sr-only">
          {text.timeline}
        </h2>
        {heading}
        <div className="ml-auto">
          <TimeRange hours={hours} onChange={setHours} />
        </div>
      </header>
      <TimeRows
        hours={hours}
        times={[...starts, ...ends]}
        present={present}
        isNow={present === now}
      >
        {claimsByMember(claims).map(({ user, own, agents }) => (
          <MemberRows
            key={user.id}
            name={user.name}
            claims={own.map(timedClaim)}
            agents={agents.map((agent) => ({
              ...agent,
              claims: agent.claims.map(timedClaim),
            }))}
          />
        ))}
        {findings.length > 0 && <FindingMarks findings={findings} />}
      </TimeRows>
    </section>
  )
}
