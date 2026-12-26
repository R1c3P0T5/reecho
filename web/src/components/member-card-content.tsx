import { competitionPath } from "@/competition-path"
import { ButtonLink } from "@/components/button-link"
import { MemberAvatar } from "@/components/member-avatar"
import { MemberWork } from "@/components/member-work"
import { NameLink } from "@/components/name-link"
import { SpecialtyPills } from "@/components/specialty-pills"
import { PopoverTitle } from "@/components/ui/popover"
import { UntrustedText } from "@/components/untrusted-text"
import { useCompetition } from "@/hooks/use-competition"
import { useMemberNames } from "@/hooks/use-member-names"
import { useMemberRoles } from "@/hooks/use-member-roles"
import { useMemberSpecialties } from "@/hooks/use-member-specialties"
import { useText } from "@/i18n/language"
import { sessionUser } from "@/session-user"
import { teamMemberPath } from "@/team-handle"

type Props = {
  userId: string
  /** One of its links was followed. */
  onLeave: () => void
}

/** Who a member is, and what they do in the competition. */
export function MemberCardContent({ userId, onLeave }: Props) {
  const text = useText()
  const { competition, board } = useCompetition()
  const name = useMemberNames().get(userId) ?? ""
  const role = useMemberRoles().get(userId)
  const specialties = useMemberSpecialties().get(userId) ?? []
  // The viewer of a competition is a member of its team.
  const handle =
    sessionUser()?.teams.find((team) => team.id === competition.team)?.handle ??
    ""
  const solved = board.challenges.filter(
    ({ state, solver }) => state === "solved" && solver?.id === userId
  ).length

  return (
    <>
      <div className="flex items-center gap-2.5">
        <MemberAvatar userId={userId} name={name} className="size-8 text-sm" />
        <div className="min-w-0">
          <PopoverTitle className="wrap-anywhere leading-5">
            <NameLink to={teamMemberPath(handle, name)} onClick={onLeave}>
              <UntrustedText>{name}</UntrustedText>
            </NameLink>
          </PopoverTitle>
          {role && (
            <p className="supporting-text text-muted-foreground">
              {text.roles[role]}
            </p>
          )}
        </div>
      </div>
      {specialties.length > 0 && <SpecialtyPills specialties={specialties} />}
      <MemberWork userId={userId} onLeave={onLeave} />
      <dl className="flex justify-between gap-2">
        <dt className="text-muted-foreground">{text.memberCard.solved}</dt>
        <dd className="tabular-nums">{solved}</dd>
      </dl>
      <ButtonLink
        to={`${competitionPath(competition)}?member=${userId}`}
        onClick={onLeave}
        size="sm"
        className="self-start"
      >
        {text.memberCard.filterBoard}
      </ButtonLink>
    </>
  )
}
