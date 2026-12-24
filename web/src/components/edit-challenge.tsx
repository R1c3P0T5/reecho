import { PencilIcon } from "lucide-react"
import { useState } from "react"

import type { ChallengeDetails, FullChallenge } from "@/api"
import { ChallengeForm } from "@/components/challenge-form"
import { EditConflict } from "@/components/edit-conflict"
import { FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { useChallengeEdit } from "@/hooks/use-challenge-edit"
import { useLateFailure } from "@/hooks/use-late-failure"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  /** The categories of the other challenges. */
  categories: string[]
  onSave: (version: number, changes: Partial<ChallengeDetails>) => Promise<void>
}

export function EditChallenge(edit: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" className="-mx-2.5" onClick={() => setOpen(true)}>
        <PencilIcon data-icon="inline-start" />
        {text.edit}
      </Button>
      <FormDialog
        title={text.editChallenge}
        open={open}
        onOpenChange={setOpen}
        className="sm:max-w-2xl"
      >
        <Edit {...edit} onDone={() => setOpen(false)} />
      </FormDialog>
    </>
  )
}

/** Starts anew each time the dialog opens. */
function Edit({
  challenge,
  categories,
  onSave,
  onDone,
}: Props & { onDone: () => void }) {
  const text = useText()
  const takeOverLate = useLateFailure()
  const { base, details, conflict, save } = useChallengeEdit(
    challenge,
    async (version, changes) => {
      try {
        await onSave(version, changes)
      } catch (error) {
        if (!takeOverLate(challenge, error)) throw error
      }
    }
  )
  return (
    <>
      {conflict && <EditConflict key={base.version} conflict={conflict} />}
      <ChallengeForm
        // The fields read their first value only.
        key={`form ${base.version}`}
        savedDetails={base}
        details={details}
        categories={categories}
        submitLabel={text.save}
        pendingLabel={text.saving}
        onSubmit={async (entered) => {
          if (await save(entered)) onDone()
        }}
      />
    </>
  )
}
