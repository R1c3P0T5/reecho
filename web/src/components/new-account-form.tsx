import { Form } from "@base-ui/react/form"

import { joinWithNewAccount, minPasswordLength, type User } from "@/api"
import { AccountNameField } from "@/components/account-name-field"
import { FailureMessage } from "@/components/failure-message"
import { PasswordField } from "@/components/password-field"
import { SubmitButton } from "@/components/submit-button"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useText } from "@/i18n/language"

type Values = { name: string; password: string }
type Props = { token: string; onJoined: (user: User) => void }

export function NewAccountForm({ token, onJoined }: Props) {
  const text = useText()
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    async ({ name, password }) =>
      onJoined(await joinWithNewAccount(token, name, password)),
    {
      invalid_name: "name",
      name_taken: "name",
      invalid_password: "password",
    }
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
      <AccountNameField hint={text.accountNameHint} autoFocus />
      <PasswordField
        name="password"
        label={text.password}
        hint={text.newPasswordHint}
        validate={validatePassword}
        autoComplete="new-password"
      />
      {formFailure && <FailureMessage failure={formFailure} />}
      <SubmitButton
        label={text.invitation.join}
        pendingLabel={text.invitation.joining}
        pending={pending}
      />
    </Form>
  )
}
