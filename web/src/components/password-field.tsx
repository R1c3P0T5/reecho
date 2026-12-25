import { EyeIcon, EyeOffIcon } from "lucide-react"
import { type ComponentProps, useState } from "react"

import { FormField } from "@/components/form-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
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
  const toggleLabel = shown
    ? text.hidePassword(field.label)
    : text.showPassword(field.label)
  const Icon = shown ? EyeOffIcon : EyeIcon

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
          className="h-9 pr-10"
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={toggleLabel}
                className="absolute top-0 right-0 text-muted-foreground"
                // The input keeps the focus and the caret, and a phone its keyboard.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setShown(!shown)}
              />
            }
          >
            <Icon />
          </TooltipTrigger>
          <TooltipContent>{toggleLabel}</TooltipContent>
        </Tooltip>
      </div>
    </FormField>
  )
}
