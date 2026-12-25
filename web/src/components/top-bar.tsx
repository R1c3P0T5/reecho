import { MenuIcon, XIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Brand } from "@/components/brand"
import { NotificationsBell } from "@/components/notifications-bell"
import { NotificationsSidebarLink } from "@/components/notifications-sidebar-link"
import { productName } from "@/components/page-title"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useText } from "@/i18n/language"

type Props = {
  menuOpen: boolean
  onMenuOpenChange: (open: boolean) => void
  navigation: ReactNode
  accountMenu: ReactNode
}

export function TopBar({
  menuOpen,
  onMenuOpenChange,
  navigation,
  accountMenu,
}: Props) {
  const text = useText()
  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b bg-background px-2 md:hidden">
      <Sheet open={menuOpen} onOpenChange={onMenuOpenChange}>
        <SheetTrigger
          render={
            <Button variant="ghost" size="icon-lg" aria-label={text.openMenu} />
          }
        >
          <MenuIcon />
        </SheetTrigger>
        <SheetContent
          side="left"
          showCloseButton={false}
          data-sidebar="expanded"
          className="gap-0 bg-sidebar p-2 motion-reduce:transition-none"
        >
          <SheetTitle className="sr-only">{text.menu}</SheetTitle>
          <div className="flex items-center justify-between">
            <Brand />
            <SheetClose
              render={
                <Button
                  variant="ghost"
                  size="icon-lg"
                  aria-label={text.close}
                />
              }
            >
              <XIcon />
            </SheetClose>
          </div>
          <ul className="mt-2">
            <li>
              <NotificationsSidebarLink />
            </li>
          </ul>
          {navigation}
          {accountMenu}
        </SheetContent>
      </Sheet>
      <span className="font-semibold">{productName}</span>
      <NotificationsBell />
    </header>
  )
}
