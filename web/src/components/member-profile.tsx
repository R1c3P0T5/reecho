import type { Member, Membership } from "@/api"
import { MemberCompetitions } from "@/components/member-competitions"
import { MemberHeading } from "@/components/member-heading"
import { MemberNow } from "@/components/member-now"
import { MemberWriteups } from "@/components/member-writeups"
import { WhenLoaded } from "@/components/when-loaded"
import { useMemberHistory } from "@/hooks/use-member-history"

type Props = { team: Membership; member: Member }

export function MemberProfile({ team, member }: Props) {
  const { loaded, retry } = useMemberHistory(team.id, member.id)
  return (
    <div className="flex flex-col gap-8">
      <MemberHeading team={team} member={member} />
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
