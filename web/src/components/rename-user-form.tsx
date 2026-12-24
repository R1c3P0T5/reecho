import { Form } from "@base-ui/react/form"

import { AccountNameField } from "@/components/account-name-field"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { PasswordField } from "@/components/password-field"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Values = { name: string; password: string }
type Props = {
  currentName: string
  onSubmit: (values: Values) => Promise<void>
}

export function RenameUserForm({ currentName, onSubmit }: Props) {
  const text = useText()
  const { submit, failure, pending } = useSubmit(onSubmit)
  const fieldErrors = useFieldErrors(failure, {
    invalid_name: "name",
    name_taken: "name",
    wrong_password: "password",
  })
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
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <DialogActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}
