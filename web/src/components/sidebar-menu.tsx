import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

import { SidebarItem } from "@/components/sidebar-item"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type Props = {
  Icon: LucideIcon
  label: string
  "aria-label"?: string
  children: ReactNode
}

export function SidebarMenu({ Icon, label, children, ...props }: Props) {
  return (
    // A modal menu locks scrolling, which moves the page.
    <DropdownMenu modal={false}>
      <SidebarItem
        Icon={Icon}
        label={label}
        render={<DropdownMenuTrigger {...props} />}
      />
      <DropdownMenuContent
        side="top"
        className="w-56 **:focus-visible:ring-2 **:focus-visible:ring-ring **:focus-visible:ring-inset"
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
