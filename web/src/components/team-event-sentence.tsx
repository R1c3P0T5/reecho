import type { TeamEvent } from "@/api"
import { NamedSentence } from "@/components/named-sentence"
import { formatList } from "@/i18n/format-list"
import { useLanguage, useText } from "@/i18n/language"
import type { TeamNames } from "@/team-activity"
import { describeTeamEvent } from "@/team-event-sentences"

type Props = { event: TeamEvent; names: TeamNames }

export function TeamEventSentence({ event, names }: Props) {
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
    <>
      {sentences.map((sentence) => (
        <NamedSentence
          key={sentence}
          sentence={text.sentences[sentence]}
          memberIds={{
            actor: event.actor.user?.id,
            // A revoked token has an owner where the others have a user.
            member: event.data.user ?? event.data.owner,
            inviter: event.data.invited_by,
          }}
          names={{
            ...mentionedNames,
            member: mentionedNames.member ?? text.formerMember,
            inviter: mentionedNames.inviter ?? text.formerMember,
          }}
        />
      ))}
      {fieldNames.length > 0 && text.changed(formatList(fieldNames, language))}
    </>
  )
}
