import { useId } from "react"

import type { Announcement } from "@/api"
import { AnnouncementByline } from "@/components/announcement-byline"
import { AnnouncementText } from "@/components/announcement-text"
import { ShowAll } from "@/components/show-all"
import { UntrustedText } from "@/components/untrusted-text"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

type Props = { announcements: Announcement[] }

/** Shows the newest announcement about a challenge that still applies, and the others on request. */
export function ChallengeAnnouncements({ announcements }: Props) {
  const text = useText().announcements
  const headingId = useId()
  const inOrder = [
    ...announcements.filter(({ withdrawn_at }) => !withdrawn_at),
    ...announcements.filter(({ withdrawn_at }) => withdrawn_at),
  ]
  const { shown, toggle } = useShortened(inOrder, 1)
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-2 rounded-md bg-card p-3"
    >
      <h2 id={headingId} className="font-semibold">
        {text.title}
      </h2>
      <ul className="flex flex-col divide-y">
        {shown.map((announcement) => (
          <li
            key={announcement.id}
            className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0"
          >
            {announcement.title && (
              <h3 className="wrap-anywhere font-medium">
                <UntrustedText>{announcement.title}</UntrustedText>
              </h3>
            )}
            <AnnouncementByline announcement={announcement} />
            <AnnouncementText announcement={announcement} headingsBelow={3} />
          </li>
        ))}
      </ul>
      {toggle && <ShowAll {...toggle} />}
    </section>
  )
}
