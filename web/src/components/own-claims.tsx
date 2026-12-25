import type { ReactNode } from "react"

import type { TeamClaim } from "@/api"
import { OwnClaim } from "@/components/own-claim"
import { ShowAll } from "@/components/show-all"
import { TitledSection } from "@/components/titled-section"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const shownAtFirst = 5

type Props = {
  /** Those of the user and their clients, the one that expires first first. */
  claims: TeamClaim[]
  competitionOf: (claim: TeamClaim) => { name: string; team?: string }
  /** The teams whose claims failed to load. */
  failures: ReactNode[]
}

/** Challenges in work by the user and their clients, in every team. */
export function OwnClaims({ claims, competitionOf, failures }: Props) {
  const text = useText()
  const { shown, toggle } = useShortened(claims, shownAtFirst)
  if (claims.length === 0 && failures.length === 0) return null
  return (
    <TitledSection
      title={text.ownClaims}
      count={failures.length === 0 ? claims.length : undefined}
    >
      {failures}
      {claims.length > 0 && (
        <ul className="divide-y border-b">
          {shown.map((claim) => (
            <OwnClaim
              key={`${claim.challenge.id} ${claim.actor.client?.id}`}
              claim={claim}
              competition={competitionOf(claim)}
            />
          ))}
        </ul>
      )}
      {toggle && (
        <ShowAll
          {...toggle}
          label={text.moreChallenges(claims.length - shownAtFirst)}
        />
      )}
    </TitledSection>
  )
}
