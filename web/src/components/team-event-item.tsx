import type { TeamEvent } from "@/api"
import { EventItem } from "@/components/event-item"
import { NamedSentence } from "@/components/named-sentence"
import { formatList } from "@/i18n/format-list"
import { useLanguage, useText } from "@/i18n/language"
import type { TeamNames } from "@/team-activity"
import { describeTeamEvent } from "@/team-event-sentences"

type Props = { event: TeamEvent; names: TeamNames }

export function TeamEventItem({ event, names }: Props) {
  const text = useText().teamActivity
  const { language } = useLanguage()
  const {
    sentences,
    names: mentionedNames,
    fields = [],
  } = describeTeamEvent(event, names)
  const fieldNames = Object.entries(text.competitionFields)
    .filter(([field]) => fields.includes(field))
    .map(([, name]) => name)
  return (
    <EventItem id={event.seq} at={event.at}>
      {sentences.map((sentence) => (
        <NamedSentence
          key={sentence}
          sentence={text.sentences[sentence]}
          names={{
            ...mentionedNames,
            member: mentionedNames.member ?? text.formerMember,
            inviter: mentionedNames.inviter ?? text.formerMember,
          }}
        />
      ))}
      {fieldNames.length > 0 && text.changed(formatList(fieldNames, language))}
    </EventItem>
  )
}
