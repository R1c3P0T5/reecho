import { Form } from "@base-ui/react/form"

import { minPasswordLength, resetPassword } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { PasswordField } from "@/components/password-field"
import { SubmitButton } from "@/components/submit-button"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useText } from "@/i18n/language"

type Values = { password: string }
type Props = { token: string; name: string; onDone: () => void }

export function ResetPasswordForm({ token, name, onDone }: Props) {
  const text = useText()
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    async ({ password }) => {
      await resetPassword(token, password)
      onDone()
    },
    { invalid_password: "password" }
  )

  function validatePassword(password: unknown) {
    const length = [...String(password)].length
    return length < minPasswordLength ? text.passwordTooShort : null
  }

  return (
    <Form<Values>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      {/* Password managers need the name to find the right entry. */}
      <input
        name="username"
        autoComplete="username"
        value={name}
        readOnly
        hidden
      />
      <PasswordField
        name="password"
        label={text.newPassword}
        hint={text.newPasswordHint}
        validate={validatePassword}
        autoComplete="new-password"
        autoFocus
      />
      {formFailure && <FailureMessage failure={formFailure} />}
      <SubmitButton
        label={text.resetPassword.submit}
        pendingLabel={text.resetPassword.pending}
        pending={pending}
      />
    </Form>
  )
}
