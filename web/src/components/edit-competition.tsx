import { PencilIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router"

import {
  type CompetitionInformation,
  type FullCompetition,
  getCompetition,
} from "@/api"
import { competitionLabels, competitionValue } from "@/competition-fields"
import { CompetitionConflict } from "@/components/competition-conflict"
import { CompetitionInformationForm } from "@/components/competition-information-form"
import { FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { competitionFields, namesOf } from "@/edits"
import { useEdit } from "@/hooks/use-edit"
import { enteredFields } from "@/hooks/use-late-failure"
import { useLanguage, useText } from "@/i18n/language"

type Props = {
  competition: FullCompetition
  onSave: (
    base: FullCompetition,
    changes: Partial<CompetitionInformation>
  ) => Promise<void>
}

export function EditCompetition(edit: Props) {
  const text = useText()
  const [open, setOpen] = useOpenFromLink()
  return (
    <>
      <Button
        variant="outline"
        className="border-input"
        onClick={() => setOpen(true)}
      >
        <PencilIcon data-icon="inline-start" />
        {text.edit}
      </Button>
      <FormDialog
        title={text.editCompetition}
        open={open}
        onOpenChange={setOpen}
        className="sm:max-w-2xl"
      >
        <Edit {...edit} onDone={() => setOpen(false)} />
      </FormDialog>
    </>
  )
}

/** Opens the dialog for a link that asks for it, but not again after a reload. */
function useOpenFromLink() {
  const location = useLocation()
  const navigate = useNavigate()
  const isAsked = location.state?.editing === true
  const [open, setOpen] = useState(isAsked)
  useEffect(() => {
    if (isAsked) navigate(location, { replace: true, state: null })
  }, [isAsked, location, navigate])
  return [open, setOpen] as const
}

/** Starts anew each time the dialog opens. */
function Edit({ competition, onSave, onDone }: Props & { onDone: () => void }) {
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
