import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

type Props = { label: string; pendingLabel: string; pending: boolean }

export function SubmitButton({ label, pendingLabel, pending }: Props) {
  return (
    <Button type="submit" size="lg" disabled={pending} focusableWhenDisabled>
      {pending ? pendingLabel : label}
      {pending && <Spinner aria-hidden="true" data-icon="inline-end" />}
    </Button>
  )
}
