import type { Ref } from "react"

import { Button } from "@/components/ui/button"
import { useFormFrame } from "@/hooks/use-form-frame"

type Props = {
  ref?: Ref<HTMLButtonElement>
  label: string
  disabled?: boolean
  className?: string
}

/** Leaves the form without saving. */
export function CancelButton({ ref, label, disabled, className }: Props) {
  const { cancel } = useFormFrame()
  return (
    <Button
      ref={ref}
      variant="secondary"
      size="lg"
      className={className}
      disabled={disabled}
      onClick={cancel}
    >
      {label}
    </Button>
  )
}
