import { type ComponentProps, useState } from "react"

import { FormField } from "@/components/form-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useText } from "@/i18n/language"

/** 1Password, LastPass, Bitwarden, Dashlane and Proton Pass each read their own attribute. */
export const managerOptOuts = {
  "data-1p-ignore": true,
  "data-lpignore": "true",
  "data-bwignore": true,
  "data-form-type": "other",
  "data-protonpass-ignore": true,
}

type Props = Omit<ComponentProps<typeof FormField>, "children"> & {
  autoComplete: "current-password" | "new-password"
  autoFocus?: boolean
  /** For a secret that is not the user's own password. */
  ignoredByManagers?: boolean
}

export function PasswordField({
  autoComplete,
  autoFocus,
  ignoredByManagers,
  ...field
}: Props) {
  const text = useText()
  const [shown, setShown] = useState(false)

  return (
    <FormField {...field}>
      <div className="relative">
        <Input
          type={shown ? "text" : "password"}
          {...(ignoredByManagers && managerOptOuts)}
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
