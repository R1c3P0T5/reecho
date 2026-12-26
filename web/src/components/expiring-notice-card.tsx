import { NoticeCard, type NoticeProps } from "@/components/notice-card"
import { useExpiry } from "@/hooks/use-expiry"

type Props = NoticeProps & {
  /** Another value gives the notice its full time again. */
  restartKey: unknown
}

/** Goes away by itself, but not while someone points at it or has the focus in it. */
export function ExpiringNoticeCard({ restartKey, ...notice }: Props) {
  const holdProps = useExpiry(notice.onDismiss, restartKey)
  return (
    <div {...holdProps}>
      <NoticeCard {...notice} />
    </div>
  )
}
