import { Form } from "@base-ui/react/form"

import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { PasswordField } from "@/components/password-field"
import { UntrustedText } from "@/components/untrusted-text"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useText } from "@/i18n/language"

export type PasswordQuestion = {
  /** Names the object that the action changes. */
  object: string
  consequence: string
  confirmLabel: string
  pendingLabel: string
  onConfirm: (password: string) => Promise<void>
}

/** Asks for the password of the user before a change to another account. */
export function PasswordConfirmForm({
  object,
  consequence,
  confirmLabel,
  pendingLabel,
  onConfirm,
}: PasswordQuestion) {
  const text = useText()
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<{
    password: string
  }>(({ password }) => onConfirm(password), { wrong_password: "password" })
  return (
    <Form<{ password: string }>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <p className="wrap-anywhere font-medium">
        <UntrustedText>{object}</UntrustedText>
      </p>
      <p className="text-pretty text-muted-foreground">{consequence}</p>
      <PasswordField
        name="password"
        label={text.users.yourPassword}
        validate={(password) => (password ? null : text.currentPasswordMissing)}
        autoComplete="current-password"
      />
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={confirmLabel}
        pendingLabel={pendingLabel}
        pending={pending}
      />
    </Form>
  )
}
