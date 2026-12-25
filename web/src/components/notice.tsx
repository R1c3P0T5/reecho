import { NoticeCard, type NoticeProps } from "@/components/notice-card"
import { NoticePortal } from "@/components/notice-stack"

/** Stays at the bottom of the page until someone dismisses it. */
export function Notice(notice: NoticeProps) {
  return (
    <NoticePortal>
      <NoticeCard {...notice} />
    </NoticePortal>
  )
}
