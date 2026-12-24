import { PendingButton } from "@/components/pending-button"

type Props = { label: string; pendingLabel: string; pending: boolean }

export function SubmitButton(props: Props) {
  return <PendingButton type="submit" {...props} />
}
