import { PendingButton } from "@/components/pending-button"

type Props = {
  label: string
  pendingLabel: string
  pending: boolean
  disabled?: boolean
}

export function SubmitButton(props: Props) {
  // The button stays focusable while disabled, so the style for the attribute does not apply.
  return (
    <PendingButton
      type="submit"
      className={props.disabled ? "opacity-50" : undefined}
      {...props}
    />
  )
}
