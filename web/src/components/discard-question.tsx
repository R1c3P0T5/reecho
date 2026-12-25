import { LeaveConfirmation } from "@/components/leave-confirmation"
import { useText } from "@/i18n/language"

type Props = { open: boolean; onKeep: () => void; onDiscard: () => void }

/** Asks before the user closes a form with unsaved input. */
export function DiscardQuestion({ open, onKeep, onDiscard }: Props) {
  const text = useText().discardInput
  return (
    <LeaveConfirmation
      open={open}
      title={text.title}
      consequence={text.consequence}
      stayLabel={text.keepEditing}
      leaveLabel={text.discard}
      onStay={onKeep}
      onLeave={onDiscard}
    />
  )
}
