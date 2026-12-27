import type { Member, Membership, User } from "@/api"
import { MemberCompetitions } from "@/components/member-competitions"
import { MemberHeading } from "@/components/member-heading"
import { MemberNow } from "@/components/member-now"
import { MemberSolveTotals } from "@/components/member-solve-totals"
import { MemberWriteups } from "@/components/member-writeups"
import { OwnMemberHeading } from "@/components/own-member-heading"
import { hasProfile, ProfileDetails } from "@/components/profile-details"
import { WhenLoaded } from "@/components/when-loaded"
import { useMemberHistory } from "@/hooks/use-member-history"

type Props = {
  team: Membership
  member: Member
  /** Set on the page of the user, who can change what it shows. */
  onOwnSaved?: (user: User) => Promise<void>
}

export function MemberProfile({ team, member, onOwnSaved }: Props) {
  const { loaded, retry } = useMemberHistory(team.id, member.id)
  return (
    <div className="flex flex-col gap-8">
      {onOwnSaved ? (
        <OwnMemberHeading team={team} member={member} onSaved={onOwnSaved} />
      ) : (
        <MemberHeading team={team} member={member}>
          {hasProfile(member) && <ProfileDetails profile={member} />}
        </MemberHeading>
      )}
      <div className="page-split">
        <div className="flex min-w-0 flex-col gap-8">
          <MemberNow teamId={team.id} userId={member.id} />
          <WhenLoaded loaded={loaded} onRetry={retry}>
            {({ competitions }) => (
              <div className="flex flex-col gap-8">
                <MemberSolveTotals competitions={competitions} />
                <MemberCompetitions competitions={competitions} />
              </div>
            )}
          </WhenLoaded>
        </div>
        {loaded.state === "loaded" && (
          <MemberWriteups competitions={loaded.value.competitions} />
        )}
      </div>
    </div>
  )
}
