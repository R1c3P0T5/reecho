import type { User } from "@/api"
import { DesktopNotificationSetting } from "@/components/desktop-notification-setting"
import { PageHeading } from "@/components/page-heading"
import { SegmentedChoice } from "@/components/segmented-choice"
import { useSidebarMode } from "@/hooks/use-sidebar-mode"
import { themes, useTheme } from "@/hooks/use-theme"
import { type Language, languages, useLanguage, useText } from "@/i18n/language"

const sidebarTriggers = ["button", "hover"] as const

const languageNames: Record<Language, string> = {
  "zh-TW": "繁體中文",
  en: "English",
}

export function PreferencesPage({ userId }: { userId: User["id"] }) {
  const text = useText()
  const [theme, changeTheme] = useTheme()
  const { language, changeLanguage } = useLanguage()
  const [sidebarMode, changeSidebarMode] = useSidebarMode()
  return (
    <>
      <PageHeading>{text.preferences}</PageHeading>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-8 gap-y-2">
        <dt className="text-muted-foreground">{text.theme.label}</dt>
        <dd className="justify-self-start">
          <SegmentedChoice
            label={text.theme.label}
            value={theme}
            choices={themes}
            labelOf={(choice) => text.theme[choice]}
            onChange={changeTheme}
          />
        </dd>
        <dt className="text-muted-foreground">{text.language}</dt>
        <dd className="justify-self-start">
          <SegmentedChoice
            label={text.language}
            value={language}
            choices={languages}
            labelOf={(choice) => languageNames[choice]}
            langOf={(choice) => choice}
            onChange={changeLanguage}
          />
        </dd>
        <DesktopNotificationSetting userId={userId} />
        {/* The phone menu has no sidebar. */}
        <dt className="text-muted-foreground max-md:hidden">
          {text.sidebar.label}
        </dt>
        <dd className="justify-self-start max-md:hidden">
          <SegmentedChoice
            label={text.sidebar.label}
            value={sidebarMode === "hover" ? "hover" : "button"}
            choices={sidebarTriggers}
            labelOf={(choice) => text.sidebar.triggers[choice]}
            onChange={(choice) =>
              changeSidebarMode(choice === "hover" ? "hover" : "expanded")
            }
          />
        </dd>
      </dl>
    </>
  )
}
