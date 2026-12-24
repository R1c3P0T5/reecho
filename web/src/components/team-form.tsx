import { Form } from "@base-ui/react/form"
import { useState } from "react"

import type { TeamDetails } from "@/api"
import { DialogActions } from "@/components/dialog-actions"
import { FailureMessage } from "@/components/failure-message"
import { NameField } from "@/components/name-field"
import { TeamHandleField } from "@/components/team-handle-field"
import { useFieldErrors } from "@/hooks/use-field-errors"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"
import { isTeamHandle } from "@/team-handle"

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
  const suggestedHandle = isTeamHandle(name.trim()) ? name.trim() : ""
  const { submit, failure, pending } = useSubmit(onSubmit)
  const fieldErrors = useFieldErrors(failure, {
    invalid_title: "name",
    invalid_handle: "handle",
    handle_taken: "handle",
  })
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
      <TeamHandleField
        handle={enteredHandle ?? suggestedHandle}
        describeAddress={team ? text.changedTeamAddress : text.teamAddress}
        onChange={setEnteredHandle}
      />
      {failure && !fieldErrors && !pending && (
        <FailureMessage failure={failure} />
      )}
      <DialogActions
        submitLabel={submitLabel}
        pendingLabel={pendingLabel}
        pending={pending}
      />
    </Form>
  )
}
