import { EllipsisIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  itemName: string
  /** Of the button that opens the menu. */
  id?: string
  children: ReactNode
  size?: "icon" | "icon-sm"
  /** Styles the trigger. */
  className?: string
  /** Marks the trigger for those that return the focus to it. */
  action?: string
  onOpenChange?: (open: boolean) => void
  /** Once the menu is gone and the focus is back. */
  onClosed?: () => void
}

export function ActionsMenu({
  itemName,
  id,
  children,
  size = "icon",
  className,
  action,
  onOpenChange,
  onClosed,
}: Props) {
  const text = useText()
  return (
    // A modal menu locks scrolling, which moves the page.
    <DropdownMenu
      modal={false}
      onOpenChange={onOpenChange}
      // The focus returns to the trigger only after this call.
      onOpenChangeComplete={(open) => {
        if (!open && onClosed) requestAnimationFrame(onClosed)
      }}
    >
      <DropdownMenuTrigger
        render={
          <Button
            id={id}
            variant="ghost"
            size={size}
            className={className}
            data-action={action}
            aria-label={text.actionsFor(visibleText(itemName))}
          />
        }
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-auto min-w-40 whitespace-nowrap"
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
