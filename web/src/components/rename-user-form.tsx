import { Form } from "@base-ui/react/form"

import { AccountNameField } from "@/components/account-name-field"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { PasswordField } from "@/components/password-field"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useText } from "@/i18n/language"

type Values = { name: string; password: string }
type Props = {
  currentName: string
  onSubmit: (values: Values) => Promise<void>
}

export function RenameUserForm({ currentName, onSubmit }: Props) {
  const text = useText()
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit(
    onSubmit,
    {
      invalid_name: "name",
      name_taken: "name",
      wrong_password: "password",
    }
  )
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
        value={currentName}
        readOnly
        hidden
      />
      <AccountNameField
        hint={text.accountNameHint}
        replacedName={currentName}
      />
      <PasswordField
        name="password"
        label={text.currentPassword}
        validate={(password) => (password ? null : text.currentPasswordMissing)}
        autoComplete="current-password"
      />
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
