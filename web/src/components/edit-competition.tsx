import { useState } from "react"

import {
  type CompetitionInformation,
  type FullCompetition,
  getCompetition,
} from "@/api"
import { competitionLabels, competitionValue } from "@/competition-fields"
import { CompetitionConflict } from "@/components/competition-conflict"
import { CompetitionInformationForm } from "@/components/competition-information-form"
import type { LogoChoice } from "@/components/logo-field"
import { competitionFields, namesOf } from "@/edits"
import { useEdit } from "@/hooks/use-edit"
import { enteredFields, useLateFailure } from "@/hooks/use-late-failure"
import { useLanguage } from "@/i18n/language"

type Props = {
  competition: FullCompetition
  onSave: (
    base: FullCompetition,
    changes: Partial<CompetitionInformation>
  ) => Promise<FullCompetition>
  onLogoChange: (choice: Exclude<LogoChoice, undefined>) => Promise<void>
  onDone: () => void
}

/** Starts anew each time the edit begins. */
export function EditCompetition({
  competition,
  onSave,
  onLogoChange,
  onDone,
}: Props) {
  const { language } = useLanguage()
  // Here, because the form starts anew after a conflict.
  const [logo, setLogo] = useState<LogoChoice>()
  const takeOverLate = useLateFailure()
  const { base, details, formNumber, conflict, save, goOnFrom } = useEdit<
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
    onSave: async (_, changes, base): Promise<void> => {
      const saved = await onSave(base, changes)
      // The form stays open if the logo then fails.
      goOnFrom(saved)
    },
  })
  async function saveLogo() {
    if (logo === undefined) return
    try {
      await onLogoChange(logo)
    } catch (error) {
      takeOverLate(competition, error)
      throw error
    }
    setLogo(undefined)
  }

  return (
    <>
      {conflict && <CompetitionConflict key={formNumber} conflict={conflict} />}
      <CompetitionInformationForm
        // The fields read their first value only.
        key={`form ${formNumber}`}
        teamId={competition.team}
        savedDetails={base}
        details={details}
        logo={{ competition, choice: logo, onChoose: setLogo }}
        onSubmit={async (entered) => {
          // Last: it has no version, so that a refused field or a conflict leaves it unsent.
          if (!(await save(entered))) return
          await saveLogo()
          onDone()
        }}
      />
    </>
  )
}
