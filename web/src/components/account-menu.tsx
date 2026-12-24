import { UserIcon } from "lucide-react"
import { Link } from "react-router"

import type { User } from "@/api"
import { MenuChoice } from "@/components/menu-choice"
import { SidebarMenu } from "@/components/sidebar-menu"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { themes, useTheme } from "@/hooks/use-theme"
import { type Language, languages, useLanguage, useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

const languageNames: Record<Language, string> = {
  "zh-TW": "繁體中文",
  en: "English",
}

type Props = { user: User; onLogOut: () => void }

export function AccountMenu({ user, onLogOut }: Props) {
  const text = useText()
  const [theme, changeTheme] = useTheme()
  const { language, changeLanguage } = useLanguage()
  return (
    <SidebarMenu
      Icon={UserIcon}
      label={user.name}
      aria-label={text.accountOf(visibleText(user.name))}
    >
      <MenuChoice
        label={text.theme.label}
        options={themes.map((value) => ({ value, label: text.theme[value] }))}
        value={theme}
        onChange={changeTheme}
      />
      <DropdownMenuSeparator />
      <MenuChoice
        label={text.language}
        options={languages.map((value) => ({
          value,
          label: languageNames[value],
          lang: value,
        }))}
        value={language}
        onChange={changeLanguage}
      />
      <DropdownMenuSeparator />
      <DropdownMenuItem render={<Link to="/settings" />}>
        {text.userSettings}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={onLogOut}>{text.logOut}</DropdownMenuItem>
    </SidebarMenu>
  )
}
