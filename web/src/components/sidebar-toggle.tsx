import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react"
import { useEffect } from "react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useText } from "@/i18n/language"
import { shortcutKey, shortcutKeys, shortcutName } from "@/shortcut"

type Props = { isExpanded: boolean; onToggle: () => void }

export function SidebarToggle({ isExpanded, onToggle }: Props) {
  const text = useText()

  useEffect(() => {
    function toggleByKey(event: KeyboardEvent) {
      // The Markdown editor makes text bold with the same keys.
      if (event.defaultPrevented || shortcutKey(event) !== "B") return
      event.preventDefault()
      onToggle()
    }
    addEventListener("keydown", toggleByKey)
    return () => removeEventListener("keydown", toggleByKey)
  })

  const label = isExpanded ? text.sidebar.collapse : text.sidebar.expand
  const Icon = isExpanded ? PanelLeftCloseIcon : PanelLeftOpenIcon
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            className="text-muted-foreground"
            aria-label={label}
            aria-keyshortcuts={shortcutKeys("B")}
            onClick={onToggle}
          />
        }
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent side="right" className="text-sm">
        <span>{label}</span>
        <span>{shortcutName("B")}</span>
      </TooltipContent>
    </Tooltip>
  )
}
