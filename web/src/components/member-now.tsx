import { TeamClaimRow } from "@/components/team-claim-row"
import { TitledSection } from "@/components/titled-section"
import { WhenLoaded } from "@/components/when-loaded"
import { useNow } from "@/hooks/use-now"
import { useTeamClaims } from "@/hooks/use-team-claims"
import { useText } from "@/i18n/language"
import { unexpired } from "@/team-claims"

type Props = { teamId: string; userId: string }

/** What a member and their clients work on now, in every competition of the team. */
export function MemberNow({ teamId, userId }: Props) {
  const text = useText()
  const { loaded, retry } = useTeamClaims(teamId)
  const now = useNow()
  return (
    <TitledSection title={text.workingNow}>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(claims) => {
          const own = unexpired(claims, now).filter(
            ({ actor }) => actor.user.id === userId
          )
          if (own.length === 0) {
            return <p className="py-2 text-muted-foreground">{text.noCards}</p>
          }
          return (
            <ul className="divide-y border-b">
              {own.map((claim) => (
                <TeamClaimRow
                  key={`${claim.challenge.id} ${claim.actor.client?.id}`}
                  claim={claim}
                />
              ))}
            </ul>
          )
        }}
      </WhenLoaded>
    </TitledSection>
  )
}
