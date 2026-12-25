import { PencilIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router"

import {
  type CompetitionInformation,
  type FullCompetition,
  getCompetition,
} from "@/api"
import { CompetitionConflict } from "@/components/competition-conflict"
import { CompetitionInformationForm } from "@/components/competition-information-form"
import { FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { competitionFields } from "@/edits"
import { useEdit } from "@/hooks/use-edit"
import { useLateFailure } from "@/hooks/use-late-failure"
import { useText } from "@/i18n/language"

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
  const takeOverLate = useLateFailure()
  const { base, details, conflict, save } = useEdit<
    CompetitionInformation,
    FullCompetition
  >({
    item: competition,
    fields: competitionFields,
    load: () => getCompetition(competition.id),
    onSave: async (_, changes, base) => {
      try {
        await onSave(base, changes)
      } catch (error) {
        if (!takeOverLate(base, error)) throw error
      }
    },
  })
  return (
    <>
      {conflict && (
        <CompetitionConflict key={base.version} conflict={conflict} />
      )}
      <CompetitionInformationForm
        // The fields read their first value only.
        key={`form ${base.version}`}
        savedDetails={base}
        details={details}
        onSubmit={async (entered) => {
          if (await save(entered)) onDone()
        }}
      />
    </>
  )
}
