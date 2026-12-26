import { Form } from "@base-ui/react/form"
import { cn } from "cn"
import { type ReactNode, useRef } from "react"

import { changePassword, minPasswordLength } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { PasswordField } from "@/components/password-field"
import { SubmitButton } from "@/components/submit-button"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useText } from "@/i18n/language"

type Passwords = { current: string; next: string }

type Props = {
  userName: string
  submitLabel: string
  secondaryAction?: ReactNode
  autoFocus?: boolean
  onChanged: () => void
}

export function PasswordForm({
  userName,
  submitLabel,
  secondaryAction,
  autoFocus,
  onChanged,
}: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  const { submit, pending, fieldErrors, formFailure } =
    useFormSubmit<Passwords>(
      async ({ current, next }) => {
        await changePassword(current, next)
        form.current?.reset()
        onChanged()
      },
      {
        wrong_password: "current",
        invalid_password: "next",
      }
    )

  function validateNext(next: unknown, { current }: Partial<Passwords>) {
    if ([...String(next)].length < minPasswordLength)
      return text.passwordTooShort
    return next === current ? text.errors.password_reused : null
  }

  return (
    <Form<Passwords>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      {/* Password managers need the name to update the right entry. */}
      <input
        name="username"
        autoComplete="username"
        value={userName}
        readOnly
        hidden
      />
      <PasswordField
        name="current"
        label={text.currentPassword}
        validate={(current) => (current ? null : text.currentPasswordMissing)}
        autoComplete="current-password"
        autoFocus={autoFocus}
      />
      <PasswordField
        name="next"
        label={text.newPassword}
        hint={text.newPasswordHint}
        validate={validateNext}
        autoComplete="new-password"
      />
      {formFailure && <FailureMessage failure={formFailure} />}
      {/* With a second action it is a page of its own, whose buttons fill the column. */}
      <div
        className={cn("flex flex-col gap-2", !secondaryAction && "items-start")}
      >
        <SubmitButton
          label={submitLabel}
          pendingLabel={text.saving}
          pending={pending}
        />
        {secondaryAction}
      </div>
    </Form>
  )
}
