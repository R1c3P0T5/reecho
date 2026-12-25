import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react"
import { useEffect } from "react"

import { SidebarItem } from "@/components/sidebar-item"
import { useText } from "@/i18n/language"
import { shortcutKey } from "@/shortcut"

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

  return (
    <SidebarItem
      Icon={isExpanded ? PanelLeftCloseIcon : PanelLeftOpenIcon}
      label={isExpanded ? text.sidebar.collapse : text.sidebar.expand}
      render={<button type="button" onClick={onToggle} />}
    />
  )
}
