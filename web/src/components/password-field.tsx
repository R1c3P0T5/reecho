import { type ComponentProps, useState } from "react"

import { FormField } from "@/components/form-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useText } from "@/i18n/language"

type Props = Omit<ComponentProps<typeof FormField>, "children"> & {
  autoComplete: "current-password" | "new-password"
  autoFocus?: boolean
}

export function PasswordField({ autoComplete, autoFocus, ...field }: Props) {
  const text = useText()
  const [shown, setShown] = useState(false)

  return (
    <FormField {...field}>
      <div className="relative">
        <Input
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          autoCapitalize="none"
          spellCheck={false}
          aria-required
          className="h-9 pr-16"
        />
        <Button
          variant="ghost"
          aria-label={
            shown
              ? text.hidePassword(field.label)
              : text.showPassword(field.label)
          }
          onClick={() => setShown(!shown)}
          className="absolute inset-y-0 right-0 h-full"
        >
          {shown ? text.hide : text.show}
        </Button>
      </div>
    </FormField>
  )
}
