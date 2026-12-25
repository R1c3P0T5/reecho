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
  children: ReactNode
}

export function ActionsMenu({ itemName, children }: Props) {
  const text = useText()
  return (
    // A modal menu locks scrolling, which moves the page.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={text.actionsFor(visibleText(itemName))}
          />
        }
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
