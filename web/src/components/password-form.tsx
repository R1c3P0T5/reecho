import { Form } from "@base-ui/react/form"
import { type ReactNode, useMemo, useRef } from "react"

import { changePassword, minPasswordLength } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { PasswordField } from "@/components/password-field"
import { SubmitButton } from "@/components/submit-button"
import { useSubmit } from "@/hooks/use-submit"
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
  const { submit, failure, pending } = useSubmit<Passwords>(
    async ({ current, next }) => {
      await changePassword(current, next)
      form.current?.reset()
      onChanged()
    }
  )
  // The form focuses the wrong field whenever this object changes.
  const fieldErrors = useMemo((): Record<string, string> | undefined => {
    const { wrong_password, invalid_password } = text.errors
    if (failure?.code === "wrong_password") return { current: wrong_password }
    if (failure?.code === "invalid_password") return { next: invalid_password }
  }, [failure, text])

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
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <div className="flex flex-col gap-2">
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
