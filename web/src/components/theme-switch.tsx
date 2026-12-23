import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { type Theme, useTheme } from "@/hooks/use-theme"

const themes = [
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonIcon },
  { value: "system", label: "System", Icon: MonitorIcon },
]

export function ThemeSwitch() {
  const [theme, changeTheme] = useTheme()

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={0}
      aria-label="Theme"
      value={theme}
      onValueChange={(value) => value && changeTheme(value as Theme)}
    >
      {themes.map(({ value, label, Icon }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          aria-label={label}
          title={label}
        >
          <Icon />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
