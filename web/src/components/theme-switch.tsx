import { type LucideIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { type Theme, useTheme } from "@/hooks/use-theme"
import { useText } from "@/i18n/language"

const themes: { value: Theme; Icon: LucideIcon }[] = [
  { value: "light", Icon: SunIcon },
  { value: "dark", Icon: MoonIcon },
  { value: "system", Icon: MonitorIcon },
]

export function ThemeSwitch() {
  const text = useText()
  const [theme, changeTheme] = useTheme()

  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={text.theme.label}
      value={[theme]}
      onValueChange={([next]) => next && changeTheme(next as Theme)}
    >
      {themes.map(({ value, Icon }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          aria-label={text.theme[value]}
          title={text.theme[value]}
        >
          <Icon />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
