import { getTeam, type Membership, type TeamClaim } from "@/api"
import { FullPageLink } from "@/components/full-page-link"
import { MemberDirectory } from "@/components/member-directory"
import { MembersAtWork } from "@/components/members-at-work"
import { TitledSection } from "@/components/titled-section"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"
import type { Loaded } from "@/loaded"
import { teamMembersPath } from "@/team-handle"

const memberEvents = ["member_changed"] as const

type Props = {
  team: Membership
  claims: Loaded<TeamClaim[]>
  onRetryClaims: () => void
}

/** Who works on what now. */
export function MembersNow({ team, claims, onRetryClaims }: Props) {
  const text = useText()
  const { loaded, refresh, retry } = useLoaded(getTeam, team.id)
  useTeamEvents(team.id, memberEvents, refresh)
  return (
    <TitledSection
      title={text.membersNow}
      count={
        loaded.state === "loaded" ? loaded.value.members.length : undefined
      }
    >
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(loadedTeam) => (
          <WhenLoaded loaded={claims} onRetry={onRetryClaims}>
            {(all) => (
              <MemberDirectory team={loadedTeam}>
                <MembersAtWork
                  handle={team.handle}
                  members={loadedTeam.members}
                  claims={all}
                />
              </MemberDirectory>
            )}
          </WhenLoaded>
        )}
      </WhenLoaded>
      <FullPageLink to={teamMembersPath(team.handle)} label={text.allMembers} />
    </TitledSection>
  )
}
