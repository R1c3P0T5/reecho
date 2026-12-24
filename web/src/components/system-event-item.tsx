import { CircleXIcon } from "lucide-react"

import type { SystemEvent } from "@/api"
import { NamedSentence } from "@/components/named-sentence"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { formatTimeOfDay } from "@/i18n/format-date-time"
import { useLanguage, useText } from "@/i18n/language"
import { isRefusal, sentencesOf } from "@/system-event-sentences"

export function SystemEventItem({ event }: { event: SystemEvent }) {
  const text = useText().systemLog
  const { language } = useLanguage()
  const { id, actor, subject, invited_by, data, address, at } = event
  const names = {
    actor: actor?.name,
    subject: subject?.name,
    inviter: invited_by?.name,
    from: data.from,
    to: data.to,
  }
  return (
    <li
      id={itemId("system-event", String(id))}
      tabIndex={-1}
      className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 gap-y-0.5 py-2 outline-none sm:grid-cols-[4rem_minmax(0,1fr)_auto]"
    >
      <time dateTime={at} className="text-muted-foreground tabular-nums">
        {formatTimeOfDay(at, language)}
      </time>
      <p className="wrap-anywhere">
        {isRefusal(event) && (
          <CircleXIcon
            className="mr-1.5 inline size-4 align-text-bottom text-destructive"
            aria-hidden="true"
          />
        )}
        {sentencesOf(event).map((sentence) => (
          <NamedSentence
            key={sentence}
            sentence={text.sentences[sentence]}
            names={names}
          />
        ))}
      </p>
      {address && (
        <p className="wrap-anywhere col-start-2 text-muted-foreground tabular-nums sm:col-start-3">
          <span className="sr-only">{text.address} </span>
          <UntrustedText>{address}</UntrustedText>
        </p>
      )}
    </li>
  )
}
