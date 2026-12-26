import { cn } from "cn"
import type { ReactNode } from "react"

import { Brand } from "@/components/brand"
import { NotificationsPopover } from "@/components/notifications-popover"
import { SidebarToggle } from "@/components/sidebar-toggle"
import { useSidebarMode } from "@/hooks/use-sidebar-mode"
import { useText } from "@/i18n/language"

type Props = { navigation: ReactNode; accountMenu: ReactNode }

export function Sidebar({ navigation, accountMenu }: Props) {
  const text = useText()
  const [mode, changeMode] = useSidebarMode()
  return (
    <div
      data-sidebar={mode}
      className="sticky top-0 h-dvh shrink-0 max-md:hidden"
    >
      <aside
        aria-label={text.sidebar.label}
        className={cn(
          "sidebar-open:w-56 flex h-full w-13 flex-col overflow-hidden border-r bg-sidebar p-2 transition-[width] duration-150 has-focus-visible:transition-none motion-reduce:transition-none",
          // Ignores a pointer passing by.
          mode === "hover" && "sidebar-open:delay-120 delay-200"
        )}
      >
        {/* Collapsed, there is no room beside the mark. */}
        <div
          className={cn(
            "flex",
            mode === "collapsed" ? "flex-col items-start" : "items-center"
          )}
        >
          <div className="min-w-9 flex-1 self-stretch">
            <Brand />
          </div>
          {mode !== "hover" && (
            <SidebarToggle
              isExpanded={mode === "expanded"}
              onToggle={() =>
                changeMode(mode === "expanded" ? "collapsed" : "expanded")
              }
            />
          )}
        </div>
        {/* Apart from the navigation, which follows the place: notifications come from every team. */}
        <ul className="mt-2">
          <li>
            <NotificationsPopover />
          </li>
        </ul>
        {navigation}
        {accountMenu}
      </aside>
      {/* Announces the change by its shortcut. */}
      <p role="status" className="sr-only">
        {text.sidebar[mode]}
      </p>
    </div>
  )
}
