import { Form } from "@base-ui/react/form"
import { useState } from "react"

import type { TeamDetails } from "@/api"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { HandleField } from "@/components/handle-field"
import { NameField } from "@/components/name-field"
import { isHandle } from "@/handle"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  /** Unset for a new team. */
  team?: TeamDetails
  submitLabel: string
  pendingLabel: string
  onSubmit: (details: TeamDetails) => Promise<void>
}

export function TeamForm({ team, submitLabel, pendingLabel, onSubmit }: Props) {
  const text = useText()
  const [name, setName] = useState(team?.name ?? "")
  const [enteredHandle, setEnteredHandle] = useState(team?.handle)
  const suggestedHandle = isHandle(name.trim()) ? name.trim() : ""
  const handle = enteredHandle ?? suggestedHandle
  useUnsavedInput(
    () => name !== (team?.name ?? "") || enteredHandle !== team?.handle
  )
  const describeUrl = team ? text.changedTeamUrl : text.teamUrl
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit(
    onSubmit,
    {
      invalid_title: "name",
      invalid_handle: "handle",
      handle_taken: "handle",
    }
  )
  return (
    <Form<TeamDetails>
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <NameField
        label={text.teamName}
        missing={text.teamNameMissing}
        defaultValue={team?.name}
        onChange={setName}
      />
      <HandleField
        handle={handle}
        hint={isHandle(handle) ? describeUrl(handle) : text.handleRule}
        onChange={setEnteredHandle}
      />
      {formFailure && <FailureMessage failure={formFailure} />}
      <DialogActions
        submitLabel={submitLabel}
        pendingLabel={pendingLabel}
        pending={pending}
      />
    </Form>
  )
}
