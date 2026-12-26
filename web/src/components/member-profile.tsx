import type { Member, Membership, User } from "@/api"
import { MemberCompetitions } from "@/components/member-competitions"
import { MemberHeading } from "@/components/member-heading"
import { MemberNow } from "@/components/member-now"
import { MemberWriteups } from "@/components/member-writeups"
import { OwnSpecialties } from "@/components/own-specialties"
import { SpecialtyPills } from "@/components/specialty-pills"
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
      <MemberHeading
        team={team}
        member={member}
        specialties={
          onOwnSaved ? (
            <OwnSpecialties
              specialties={member.specialties}
              onSaved={onOwnSaved}
            />
          ) : (
            member.specialties.length > 0 && (
              <SpecialtyPills specialties={member.specialties} />
            )
          )
        }
      />
      <div className="page-split">
        <div className="flex min-w-0 flex-col gap-8">
          <MemberNow teamId={team.id} userId={member.id} />
          <WhenLoaded loaded={loaded} onRetry={retry}>
            {({ competitions }) => (
              <MemberCompetitions competitions={competitions} />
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
