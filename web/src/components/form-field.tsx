import { Field } from "@base-ui/react/field"
import type { ReactNode } from "react"

import { Label } from "@/components/ui/label"

type Props = {
  name: string
  label: string
  hint?: string
  validate?: Field.Root.Props["validate"]
  children: ReactNode
}

export function FormField({ name, label, hint, validate, children }: Props) {
  return (
    <Field.Root name={name} validate={validate} className="flex flex-col gap-2">
      <Field.Label render={<Label />}>{label}</Field.Label>
      {children}
      {hint && (
        <Field.Description className="wrap-anywhere text-muted-foreground data-invalid:hidden">
          {hint}
        </Field.Description>
      )}
      <Field.Error className="text-destructive" />
    </Field.Root>
  )
}
