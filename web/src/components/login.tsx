import { Form } from "@base-ui/react/form"

import { logIn, type User } from "@/api"
import { CenteredPage } from "@/components/centered-page"
import { FailureMessage } from "@/components/failure-message"
import { FormField } from "@/components/form-field"
import { LoginBackground } from "@/components/login-background"
import { productName } from "@/components/page-title"
import { PasswordField } from "@/components/password-field"
import { SubmitButton } from "@/components/submit-button"
import { Input } from "@/components/ui/input"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Credentials = { name: string; password: string }
type Props = { expired: boolean; onEnter: (user: User) => void }

export function Login({ expired, onEnter }: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit<Credentials>(
    async ({ name, password }) => onEnter(await logIn(name, password))
  )

  return (
    <CenteredPage
      title={text.logIn}
      heading={productName}
      description={expired ? text.sessionEnded : text.logInTo(location.host)}
    >
      <LoginBackground />
      <Form<Credentials> onFormSubmit={submit} className="flex flex-col gap-4">
        <FormField
          name="name"
          label={text.name}
          validate={(name) => (name ? null : text.nameMissing)}
        >
          <Input
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            aria-required
            className="h-9"
          />
        </FormField>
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
    </CenteredPage>
  )
}
