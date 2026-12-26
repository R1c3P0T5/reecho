import type { Member, Membership } from "@/api"
import { MemberActions } from "@/components/member-actions"
import { MemberAvatar } from "@/components/member-avatar"
import { NameLink } from "@/components/name-link"
import { SpecialtyPills } from "@/components/specialty-pills"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"
import { teamMemberPath } from "@/team-handle"

type Props = {
  member: Member
  team: Membership
  isYou: boolean
  onChanged: () => Promise<void>
}

export function MemberItem({ member, team, isYou, onChanged }: Props) {
  const text = useText()
  return (
    <li
      id={itemId("member", member.id)}
      tabIndex={-1}
      className="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset grid min-h-12 grid-cols-[minmax(0,1fr)_5rem_auto] items-center gap-x-4 py-2"
    >
      <div className="flex min-w-0 gap-1.5">
        <span className="flex h-lh shrink-0 items-center">
          <MemberAvatar userId={member.id} name={member.name} />
        </span>
        <div className="wrap-anywhere min-w-0">
          <p>
            <NameLink to={teamMemberPath(team.handle, member.name)}>
              <UntrustedText>{member.name}</UntrustedText>
            </NameLink>
            {isYou && <span className="text-muted-foreground">{text.you}</span>}
          </p>
          {member.invited_by && (
            <p className="text-muted-foreground">
              <UntrustedText>
                {text.invitedBy(member.invited_by.name)}
              </UntrustedText>
            </p>
          )}
          {member.specialties.length > 0 && (
            <SpecialtyPills specialties={member.specialties} className="mt-1" />
          )}
        </div>
      </div>
      <p className="text-muted-foreground">{text.roles[member.role]}</p>
      {team.role === "captain" && (
        <MemberActions
          member={member}
          teamId={team.id}
          isYou={isYou}
          onChanged={onChanged}
        />
      )}
    </li>
  )
}
