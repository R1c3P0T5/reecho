import { cn } from "cn"
import { PanelLeftIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Brand } from "@/components/brand"
import { MainNavigation } from "@/components/main-navigation"
import { MenuChoice } from "@/components/menu-choice"
import { SidebarMenu } from "@/components/sidebar-menu"
import { sidebarModes, useSidebarMode } from "@/hooks/use-sidebar-mode"
import { useText } from "@/i18n/language"

const motion = "transition-[width] duration-150 motion-reduce:transition-none"

export function Sidebar({ children }: { children: ReactNode }) {
  const text = useText()
  const [mode, changeMode] = useSidebarMode()
  return (
    <div
      data-sidebar={mode}
      className={cn(
        "sticky top-0 z-30 h-dvh shrink-0 max-md:hidden",
        motion,
        mode === "expanded" ? "w-56" : "w-13"
      )}
    >
      <aside
        aria-label={text.sidebar.label}
        className={cn(
          "sidebar-open:w-56 flex h-full w-13 flex-col overflow-hidden border-r bg-sidebar p-2 has-focus-visible:transition-none",
          motion,
          // Ignores a pointer passing by.
          mode === "hover" &&
            "sidebar-open:shadow-lg sidebar-open:delay-120 delay-200"
        )}
      >
        <Brand />
        <MainNavigation />
        <div className="flex flex-col gap-1">
          <SidebarMenu Icon={PanelLeftIcon} label={text.sidebar.label}>
            <MenuChoice
              label={text.sidebar.label}
              options={sidebarModes.map((value) => ({
                value,
                label: text.sidebar[value],
              }))}
              value={mode}
              onChange={changeMode}
            />
          </SidebarMenu>
          {children}
        </div>
      </aside>
      {/* Announces the Ctrl+B change. */}
      <p role="status" className="sr-only">
        {text.sidebar[mode]}
      </p>
    </div>
  )
}
