import type { CompetitionInformation } from "@/api"
import { ChangedText } from "@/components/changed-text"
import { EditConflict } from "@/components/edit-conflict"
import { ValueChange } from "@/components/value-change"
import { type CompetitionField, type Conflict, linkLines } from "@/edits"
import { formatDateTime } from "@/i18n/format-date-time"
import { useLanguage, useText } from "@/i18n/language"

export function CompetitionConflict({
  conflict,
}: {
  conflict: Conflict<CompetitionInformation>
}) {
  const text = useText()
  const labels: Record<CompetitionField, string> = {
    name: text.competitionName,
    handle: text.handle,
    starts_at: text.starts,
    ends_at: text.ends,
    format: text.format,
    team_size: text.teamSize,
    weight: text.weight,
    flag_format: text.flagFormat,
    website: text.website,
    ctftime_url: "CTFtime",
    links: text.moreLinks,
    description: text.competitionDescription,
  }
  return (
    <EditConflict
      title={text.editConflict.competition}
      conflict={conflict}
      labels={labels}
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
  if (field === "description") {
    return <ChangedText before={before[field]} after={after[field]} />
  }
  if (field === "links") {
    return (
      <ChangedText
        before={linkLines(before.links)}
        after={linkLines(after.links)}
      />
    )
  }
  const show = (information: CompetitionInformation) => {
    if (field === "format") {
      return information.format && text.formats[information.format]
    }
    if (field === "starts_at" || field === "ends_at") {
      const time = information[field]
      return time && formatDateTime(time, language)
    }
    return information[field]
  }
  return <ValueChange from={show(before)} to={show(after)} />
}
