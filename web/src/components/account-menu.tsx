import { UserIcon } from "lucide-react"
import { Link } from "react-router"

import type { User } from "@/api"
import { SidebarMenu } from "@/components/sidebar-menu"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = { user: User; onLogOut: () => void }

export function AccountMenu({ user, onLogOut }: Props) {
  const text = useText()
  return (
    <SidebarMenu
      icon={<UserIcon />}
      label={user.name}
      aria-label={text.accountOf(visibleText(user.name))}
    >
      <DropdownMenuItem render={<Link to="/settings/account" />}>
        {text.settings}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onLogOut}>{text.logOut}</DropdownMenuItem>
    </SidebarMenu>
  )
}
