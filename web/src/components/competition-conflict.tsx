import type { CompetitionInformation } from "@/api"
import { competitionLabels, competitionValue } from "@/competition-fields"
import { ChangedText } from "@/components/changed-text"
import { EditConflict } from "@/components/edit-conflict"
import { ValueChange } from "@/components/value-change"
import type { CompetitionField, Conflict } from "@/edits"
import { useLanguage, useText } from "@/i18n/language"

export function CompetitionConflict({
  conflict,
}: {
  conflict: Conflict<CompetitionInformation>
}) {
  const text = useText()
  return (
    <EditConflict
      title={text.editConflict.competition}
      conflict={conflict}
      labels={competitionLabels(text)}
      showChange={(field) => <FieldChange field={field} conflict={conflict} />}
    />
  )
}

type FieldChangeProps = {
  field: CompetitionField
  conflict: Conflict<CompetitionInformation>
}

function FieldChange({ field, conflict: { before, after } }: FieldChangeProps) {
  const text = useText()
  const { language } = useLanguage()
  const show = (information: CompetitionInformation) =>
    competitionValue(information, field, text, language)
  if (field === "description" || field === "links") {
    return (
      <ChangedText before={String(show(before))} after={String(show(after))} />
    )
  }
  return <ValueChange from={show(before)} to={show(after)} />
}
