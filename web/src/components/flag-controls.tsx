import { type ReactNode, useMemo, useState } from "react"

import type { FlagDetails, FullChallenge, SavedFlag } from "@/api"
import { FlagForm } from "@/components/flag-form"
import { FlagOutcome, type SavingOutcome } from "@/components/flag-outcome"
import { FormDialog } from "@/components/form-dialog"
import { flagElement, stateAfterSaving } from "@/flags"
import { FlagControlContext } from "@/hooks/use-flag-control"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  onSave: (details: FlagDetails) => Promise<SavedFlag>
  children: ReactNode
}

/** Gives the flags below it their actions, with the dialogs. They outlast a change of the layout. */
export function FlagControls({ challenge, onSave, children }: Props) {
  const text = useText()
  const [isAdding, setIsAdding] = useState(false)
  const [outcome, setOutcome] = useState<SavingOutcome>()
  const [lastChanged, setLastChanged] = useState<string>()
  const control = useMemo(
    () => ({
      openFlagForm: () => {
        setOutcome(undefined)
        setIsAdding(true)
      },
      lastChanged,
    }),
    [lastChanged]
  )

  async function save(details: FlagDetails) {
    const { id, status, warning, isNew } = await onSave(details)
    setOutcome({
      id,
      earlierStatus: isNew ? undefined : status,
      hasOtherFormat: warning === "flag_format_mismatch",
      state: stateAfterSaving(challenge.state),
    })
    setLastChanged(id)
    setIsAdding(false)
  }

  return (
    <FlagControlContext value={control}>
      {children}
      <FormDialog
        title={text.newFlag}
        open={isAdding}
        onOpenChange={setIsAdding}
        elementToFocus={() => (outcome ? flagElement(outcome.id) : null)}
      >
        <FlagForm challenge={challenge} onSubmit={save} />
      </FormDialog>
      <FlagOutcome outcome={outcome} onDismiss={() => setOutcome(undefined)} />
    </FlagControlContext>
  )
}
