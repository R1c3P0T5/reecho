import { Link } from "react-router"

import type { Membership, User } from "@/api"
import { MemberAvatar } from "@/components/member-avatar"
import { SidebarMenu } from "@/components/sidebar-menu"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"
import { teamMemberPath } from "@/team-handle"
import { visibleText } from "@/visible-text"

type Props = {
  user: User
  /** The team of "My page", unset where no one team is meant. */
  team?: Membership
  onLogOut: () => void
}

export function AccountMenu({ user, team, onLogOut }: Props) {
  const text = useText()
  return (
    <SidebarMenu
      icon={<MemberAvatar userId={user.id} name={user.name} />}
      label={user.name}
      aria-label={text.accountOf(visibleText(user.name))}
    >
      {team && (
        <DropdownMenuItem
          render={<Link to={teamMemberPath(team.handle, user.name)} />}
        >
          {text.myPage}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem render={<Link to="/settings/account" />}>
        {text.settings}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onLogOut}>{text.logOut}</DropdownMenuItem>
    </SidebarMenu>
  )
}
