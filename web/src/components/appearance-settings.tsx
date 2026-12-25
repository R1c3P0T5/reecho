import { SegmentedChoice } from "@/components/segmented-choice"
import { SettingsSection } from "@/components/settings-section"
import { themes, useTheme } from "@/hooks/use-theme"
import { type Language, languages, useLanguage, useText } from "@/i18n/language"

const languageNames: Record<Language, string> = {
  "zh-TW": "繁體中文",
  en: "English",
}

export function AppearanceSettings() {
  const text = useText()
  const [theme, changeTheme] = useTheme()
  const { language, changeLanguage } = useLanguage()
  return (
    <SettingsSection title={text.appearance}>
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
      </dl>
    </SettingsSection>
  )
}
