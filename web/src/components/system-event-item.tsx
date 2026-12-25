import { CircleXIcon } from "lucide-react"

import type { SystemEvent } from "@/api"
import { EventItem } from "@/components/event-item"
import { NamedSentence } from "@/components/named-sentence"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { isRefusal, sentencesOf } from "@/system-event-sentences"

export function SystemEventItem({ event }: { event: SystemEvent }) {
  const text = useText().systemLog
  const { id, actor, subject, invited_by, data, address, at } = event
  const names = {
    actor: actor?.name,
    subject: subject?.name,
    inviter: invited_by?.name,
    from: data.from,
    to: data.to,
    team: data.name,
    handle: data.handle,
    members: data.members?.toString(),
    competitions: data.competitions?.toString(),
  }
  return (
    <EventItem
      id={id}
      at={at}
      detail={
        address && (
          <>
            <span className="sr-only">{text.address} </span>
            <UntrustedText>{address}</UntrustedText>
          </>
        )
      }
    >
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
    </EventItem>
  )
}
