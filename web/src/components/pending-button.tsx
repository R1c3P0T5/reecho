import type { ComponentProps } from "react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

type Props = ComponentProps<typeof Button> & {
  label: string
  pendingLabel: string
  pending: boolean
}

export function PendingButton({
  label,
  pendingLabel,
  pending,
  ...button
}: Props) {
  return (
    <Button size="lg" {...button} disabled={pending} focusableWhenDisabled>
      {pending ? pendingLabel : label}
      {pending && <Spinner aria-hidden="true" data-icon="inline-end" />}
    </Button>
  )
}
