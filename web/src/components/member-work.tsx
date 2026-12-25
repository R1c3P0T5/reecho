import { useId } from "react"

import { activeClaims } from "@/claims"
import { ActorLabel } from "@/components/actor-label"
import { ChallengeLink } from "@/components/challenge-link"
import { ClientAvatar } from "@/components/client-avatar"
import { TimeLeft } from "@/components/time-left"
import { useCompetition } from "@/hooks/use-competition"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = { userId: string; onLeave: () => void }

/** What a member and their clients work on now. */
export function MemberWork({ userId, onLeave }: Props) {
  const text = useText()
  const { challenges } = useCompetition().board
  const now = useNow()
  const heading = useId()
  const work = challenges.flatMap((challenge) =>
    activeClaims(challenge.claims, now)
      .filter(({ actor }) => actor.user.id === userId)
      .map((claim) => ({ challenge, claim }))
  )

  return (
    <section aria-labelledby={heading} className="flex flex-col gap-1">
      <h3 id={heading} className="text-muted-foreground">
        {text.workingNow}
      </h3>
      {work.length === 0 ? (
        <p>{text.noCards}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {work.map(({ challenge, claim }) => (
            <li key={claim.id}>
              <div className="flex justify-between gap-2">
                <ChallengeLink challenge={challenge} onClick={onLeave} />
                <span className="supporting-text text-muted-foreground leading-5">
                  <TimeLeft claim={claim} />
                </span>
              </div>
              {claim.actor.client && (
                <p className="flex supporting-text text-muted-foreground leading-5">
                  <ActorLabel
                    avatar={<ClientAvatar ownerId={userId} />}
                    name={claim.actor.client.name}
                  />
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
