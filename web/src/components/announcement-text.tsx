import { headlineOf } from "@/announcements"
import type { Announcement } from "@/api"
import { Markdown } from "@/components/markdown"
import { OrganizerText } from "@/components/organizer-text"
import { useText } from "@/i18n/language"

type Props = {
  announcement: Announcement
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
}

/** What an announcement says: the text of the organizers on CTFd, or that of a member. */
export function AnnouncementText({ announcement, headingsBelow }: Props) {
  const text = useText().announcements
  const { competition, external_id, text: content, truncated } = announcement
  if (external_id === null) {
    return <Markdown headingsBelow={headingsBelow}>{content}</Markdown>
  }
  return (
    <>
      {content && (
        <OrganizerText
          competitionId={competition}
          files={[]}
          pictures={[]}
          name={headlineOf(announcement)}
          headingsBelow={headingsBelow}
        >
          {content}
        </OrganizerText>
      )}
      {truncated && (
        <p className="supporting-text text-muted-foreground">
          {text.truncated}
        </p>
      )}
    </>
  )
}
