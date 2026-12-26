import type { ChallengeState } from "@/api"
import { FormDialog } from "@/components/form-dialog"
import { StateLabel } from "@/components/state-label"
import { StateNoteForm } from "@/components/state-note-form"
import { UntrustedText } from "@/components/untrusted-text"
import type { NotedState } from "@/hooks/use-moves"
import { useText } from "@/i18n/language"

type Props = {
  state: NotedState
  currentState: ChallengeState
  challengeName: string
  category: string
  open: boolean
  onClose: () => void
  onSubmit: (note: string) => Promise<void>
  elementToFocus: () => HTMLElement | null
}

/** Asks for the note of a state before a challenge moves there. */
export function StateNote({
  state,
  currentState,
  challengeName,
  category,
  open,
  onClose,
  onSubmit,
  elementToFocus,
}: Props) {
  const text = useText()
  const { title, label, action, missing } = text.stateNote[state]
  return (
    <FormDialog
      title={title}
      open={open}
      onOpenChange={onClose}
      elementToFocus={elementToFocus}
    >
      <div className="flex items-start justify-between gap-4">
        <p className="wrap-anywhere font-medium">
          <UntrustedText>{challengeName}</UntrustedText>
        </p>
        <StateLabel state={currentState} />
      </div>
      <StateNoteForm
        category={category}
        label={label}
        missing={missing}
        submitLabel={action}
        onSubmit={async (note) => {
          await onSubmit(note)
          onClose()
        }}
      />
    </FormDialog>
  )
}
