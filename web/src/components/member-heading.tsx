import { Link } from "react-router"

import type { Member, Membership } from "@/api"
import { MemberAvatar } from "@/components/member-avatar"
import { PageHeading } from "@/components/page-heading"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { teamPath } from "@/team-handle"

type Props = { team: Membership; member: Member }

export function MemberHeading({ team, member }: Props) {
  const text = useText()
  return (
    <div className="flex items-start gap-3">
      <MemberAvatar
        userId={member.id}
        name={member.name}
        className="size-12 text-lg"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <PageHeading>{member.name}</PageHeading>
        <p className="wrap-anywhere flex flex-wrap gap-x-3 text-muted-foreground">
          <span>{text.roles[member.role]}</span>
          <Link
            to={teamPath(team.handle)}
            className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UntrustedText>{team.name}</UntrustedText>
          </Link>
        </p>
      </div>
    </div>
  )
}
