import type { Announcement } from "@/api"
import { Byline } from "@/components/byline"
import { useText } from "@/i18n/language"

/** Who passed an announcement on, when it was published, and whether it still applies. */
export function AnnouncementByline({
  announcement,
}: {
  announcement: Announcement
}) {
  const text = useText().announcements
  const { actor, published_at, withdrawn_at } = announcement
  return (
    <Byline actor={actor} at={published_at}>
      {withdrawn_at && (
        <span className="font-medium text-foreground">{text.withdrawn}</span>
      )}
    </Byline>
  )
}
