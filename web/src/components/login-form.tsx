import { Form } from "@base-ui/react/form"

import { logIn, type User } from "@/api"
import { AccountNameField } from "@/components/account-name-field"
import { FailureMessage } from "@/components/failure-message"
import { PasswordField } from "@/components/password-field"
import { SubmitButton } from "@/components/submit-button"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Credentials = { name: string; password: string }

export function LoginForm({ onEnter }: { onEnter: (user: User) => void }) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<Credentials>(
    async ({ name, password }) => onEnter(await logIn(name, password))
  )

  return (
    <Form<Credentials> onFormSubmit={submit} className="flex flex-col gap-4">
      <AccountNameField autoFocus />
      <PasswordField
        name="password"
        label={text.password}
        validate={(password) => (password ? null : text.passwordMissing)}
        autoComplete="current-password"
      />
      {failure && !pending && <FailureMessage failure={failure} />}
      <SubmitButton
        label={text.logIn}
        pendingLabel={text.loggingIn}
        pending={pending}
      />
    </Form>
  )
}
