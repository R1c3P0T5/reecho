import { useId } from "react"

import type { Announcement } from "@/api"
import { Byline } from "@/components/byline"
import { Markdown } from "@/components/markdown"
import { ShowAll } from "@/components/show-all"
import { UntrustedText } from "@/components/untrusted-text"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

type Props = { announcements: Announcement[] }

/** Shows the newest announcement about a challenge, and the older ones on request. */
export function ChallengeAnnouncements({ announcements }: Props) {
  const text = useText().announcements
  const headingId = useId()
  const { shown, toggle } = useShortened(announcements, 1)
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-2 rounded-md bg-card p-3"
    >
      <h2 id={headingId} className="font-semibold">
        {text.title}
      </h2>
      <ul className="flex flex-col divide-y">
        {shown.map(({ id, title, text, actor, published_at }) => (
          <li
            key={id}
            className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0"
          >
            {title && (
              <h3 className="wrap-anywhere font-medium">
                <UntrustedText>{title}</UntrustedText>
              </h3>
            )}
            <Byline actor={actor} at={published_at} />
            <Markdown headingsBelow={3}>{text}</Markdown>
          </li>
        ))}
      </ul>
      {toggle && <ShowAll {...toggle} />}
    </section>
  )
}
