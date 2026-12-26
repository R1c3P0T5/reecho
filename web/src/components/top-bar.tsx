import { MenuIcon, XIcon } from "lucide-react"
import { type ReactNode, useRef } from "react"
import { useLocation, useNavigation } from "react-router"

import { Brand } from "@/components/brand"
import { HomeLink } from "@/components/home-link"
import { NotificationsBell } from "@/components/notifications-bell"
import { NotificationsMenuItem } from "@/components/notifications-menu-item"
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
import { pageKeyOf } from "@/page-key"

type Props = {
  menuOpen: boolean
  onMenuOpenChange: (open: boolean) => void
  notificationsOpen: boolean
  onNotificationsOpenChange: (open: boolean) => void
  navigation: ReactNode
  accountMenu: ReactNode
}

export function TopBar({
  menuOpen,
  onMenuOpenChange,
  notificationsOpen,
  onNotificationsOpenChange,
  navigation,
  accountMenu,
}: Props) {
  const text = useText()
  const page = pageKeyOf(useLocation())
  const isNavigating = useNavigation().state !== "idle"
  const openedOn = useRef(page)
  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-2 floating-background border-b px-2 md:hidden">
      <Sheet
        open={menuOpen}
        onOpenChange={(open) => {
          if (open) openedOn.current = page
          onMenuOpenChange(open)
        }}
      >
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
          // The notification panel, when opened from here, takes the focus,
          // and so does the heading of another page.
          finalFocus={() =>
            !notificationsOpen && !isNavigating && page === openedOn.current
          }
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
              <NotificationsMenuItem
                onOpenPanel={() => {
                  onMenuOpenChange(false)
                  onNotificationsOpenChange(true)
                }}
              />
            </li>
          </ul>
          {navigation}
          {accountMenu}
        </SheetContent>
      </Sheet>
      <HomeLink className="-mx-2 h-10 px-2">{productName}</HomeLink>
      <NotificationsBell
        panelOpen={notificationsOpen}
        onPanelOpenChange={onNotificationsOpenChange}
      />
    </header>
  )
}
