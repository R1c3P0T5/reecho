import {
  type CompetitionInformation,
  type FullCompetition,
  getCompetition,
} from "@/api"
import { competitionLabels, competitionValue } from "@/competition-fields"
import { CompetitionConflict } from "@/components/competition-conflict"
import { CompetitionInformationForm } from "@/components/competition-information-form"
import { competitionFields, namesOf } from "@/edits"
import { useEdit } from "@/hooks/use-edit"
import { enteredFields } from "@/hooks/use-late-failure"
import { useLanguage } from "@/i18n/language"

type Props = {
  competition: FullCompetition
  onSave: (
    base: FullCompetition,
    changes: Partial<CompetitionInformation>
  ) => Promise<void>
  onDone: () => void
}

/** Starts anew each time the edit begins. */
export function EditCompetition({ competition, onSave, onDone }: Props) {
  const { language } = useLanguage()
  const { base, details, conflict, save } = useEdit<
    CompetitionInformation,
    FullCompetition
  >({
    pageItem: competition,
    subject: `${competition.id} edit`,
    title: (text) => text.editCompetition,
    describe: (changes, text) => {
      const information = { ...competition, ...changes }
      return enteredFields(
        namesOf(competitionFields).map((name) => [
          competitionLabels(text)[name],
          name in changes
            ? String(competitionValue(information, name, text, language) ?? "")
            : undefined,
        ])
      )
    },
    item: competition,
    fields: competitionFields,
    load: () => getCompetition(competition.id),
    onSave: (_, changes, base) => onSave(base, changes),
  })
  return (
    <>
      {conflict && (
        <CompetitionConflict key={base.version} conflict={conflict} />
      )}
      <CompetitionInformationForm
        // The fields read their first value only.
        key={`form ${base.version}`}
        teamId={competition.team}
        savedDetails={base}
        details={details}
        onSubmit={async (entered) => {
          if (await save(entered)) onDone()
        }}
      />
    </>
  )
}
