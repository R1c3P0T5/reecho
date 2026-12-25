import { useContext } from "react"

import { shownCount } from "@/components/unread-badge"
import { NotificationsContext } from "@/hooks/use-notifications"
import { visibleText } from "@/visible-text"

export const productName = "Reecho"

export function PageTitle({ page }: { page: string }) {
  // Pages for visitors have no notifications.
  const unread = useContext(NotificationsContext)?.unread
  const mark = unread ? `(${shownCount(unread)}) ` : ""
  return <title>{`${mark}${visibleText(page)} · ${productName}`}</title>
}
