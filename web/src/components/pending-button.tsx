import type { LucideIcon } from "lucide-react"
import type { ComponentProps } from "react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

type Props = ComponentProps<typeof Button> & {
  label: string
  pendingLabel: string
  pending: boolean
  /** Stands before the label, and the spinner takes its place. */
  icon?: LucideIcon
}

export function PendingButton({
  label,
  pendingLabel,
  pending,
  disabled,
  icon: Icon,
  ...button
}: Props) {
  return (
    <Button
      size="lg"
      {...button}
      disabled={pending || disabled}
      focusableWhenDisabled
    >
      {Icon &&
        (pending ? (
          <Spinner
            aria-hidden="true"
            data-icon="inline-start"
            className={button.size === "sm" ? "size-3.5" : undefined}
          />
        ) : (
          <Icon data-icon="inline-start" />
        ))}
      {pending ? pendingLabel : label}
      {pending && !Icon && (
        <Spinner aria-hidden="true" data-icon="inline-end" />
      )}
    </Button>
  )
}
