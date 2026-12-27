import { useContext } from "react"

import { DiscordName } from "@/components/discord-name"
import { MemberAvatar } from "@/components/member-avatar"
import { MemberBio } from "@/components/member-bio"
import { MemberCompetitionSummary } from "@/components/member-competition-summary"
import { NameLink } from "@/components/name-link"
import { SpecialtyPills } from "@/components/specialty-pills"
import { UntrustedText } from "@/components/untrusted-text"
import { CompetitionContext } from "@/hooks/use-competition"
import { useMemberNames } from "@/hooks/use-member-names"
import { useMemberRoles } from "@/hooks/use-member-roles"
import { useMemberTeam } from "@/hooks/use-member-team"
import { useMembersById } from "@/hooks/use-members-by-id"
import { useText } from "@/i18n/language"
import { sessionUser } from "@/session-user"
import { teamMemberPath } from "@/team-handle"

type Props = {
  userId: string
  /** One of its links was followed. */
  onLeave: () => void
}

/** Who a member is, and what they do in the competition, on a page of one. */
export function MemberCardContent({ userId, onLeave }: Props) {
  const text = useText()
  const isInCompetition = useContext(CompetitionContext) !== null
  const teamId = useMemberTeam()
  const name = useMemberNames().get(userId) ?? ""
  const role = useMemberRoles().get(userId)
  const member = useMembersById().get(userId)
  // Whoever sees the members of a team belongs to it.
  const handle =
    sessionUser()?.teams.find((team) => team.id === teamId)?.handle ?? ""

  return (
    <>
      <div className="flex items-center gap-2.5">
        <MemberAvatar
          userId={userId}
          name={name}
          className="size-10 text-base"
        />
        <div className="min-w-0">
          <p className="wrap-anywhere font-medium leading-5">
            <NameLink to={teamMemberPath(handle, name)} onClick={onLeave}>
              <UntrustedText>{name}</UntrustedText>
            </NameLink>
          </p>
          {role && (
            <p className="supporting-text text-muted-foreground">
              {text.roles[role]}
            </p>
          )}
        </div>
      </div>
      {member && (
        <>
          <MemberBio bio={member.bio} className="line-clamp-2" />
          {member.specialties.length > 0 && (
            <SpecialtyPills specialties={member.specialties} />
          )}
          {member.discord && <DiscordName name={member.discord} />}
        </>
      )}
      {isInCompetition && (
        <MemberCompetitionSummary userId={userId} onLeave={onLeave} />
      )}
    </>
  )
}
