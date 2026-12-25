import { Form } from "@base-ui/react/form"
import { useRef, useState } from "react"

import type { ApiTokenDetails, Membership } from "@/api"
import {
  ApiTokenCompetitionField,
  type Choice,
} from "@/components/api-token-competition-field"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormFields } from "@/components/form-fields"
import { NameField } from "@/components/name-field"
import { RadioField } from "@/components/radio-field"
import { SelectField } from "@/components/select-field"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { serverNow } from "@/server-clock"

const dayMs = 24 * 60 * 60 * 1000
const lifetimes = [7, 30, 90]
const defaultDays = 30

type Values = {
  name: string
  access: "write" | "read"
  days: number | "never"
}

type Props = {
  /** At least one when the form opens. */
  teams: Membership[]
  onSubmit: (teamId: string, details: ApiTokenDetails) => Promise<void>
}

export function ApiTokenForm({ teams, onSubmit }: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  const [team, setTeam] = useState<Choice>(teams[0])
  const [firstTeamId] = useState(team.id)
  const [competition, setCompetition] = useState<Choice | null>(null)
  const teamOptions = teams.map(({ id, name }) => ({ value: id, label: name }))
  // The chosen team stays when the user has left it, so that the choice does not change by itself.
  if (!teams.some(({ id }) => id === team.id)) {
    teamOptions.push({
      value: team.id,
      label: text.noLongerAvailable(team.name),
    })
  }
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    ({ name, access, days }) =>
      onSubmit(team.id, {
        name,
        read_only: access === "read",
        competition: competition?.id,
        expires_at:
          days === "never"
            ? undefined
            : new Date(serverNow() + days * dayMs).toISOString(),
      }),
    {
      invalid_title: "name",
      invalid_agent_expiry: "days",
      competition_not_found: "competition",
    }
  )
  useUnsavedInput(() => {
    if (!form.current) return false
    const values = new FormData(form.current)
    return (
      values.get("name") !== "" ||
      values.get("access") !== "write" ||
      values.get("days") !== String(defaultDays) ||
      competition !== null ||
      team.id !== firstTeamId
    )
  })

  return (
    <Form<Values>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <NameField label={text.tokenName} missing={text.tokenNameMissing} />
        {teamOptions.length > 1 && (
          <SelectField
            name="team"
            label={text.team}
            options={teamOptions}
            value={team.id}
            onChange={(id) => {
              const chosen = teams.find((t) => t.id === id)
              if (!chosen || chosen.id === team.id) return
              setTeam(chosen)
              setCompetition(null)
            }}
          />
        )}
        <ApiTokenCompetitionField
          key={team.id}
          teamId={team.id}
          chosen={competition}
          onChoose={setCompetition}
        />
        <RadioField
          name="access"
          label={text.tokenAccess}
          options={[
            { value: "write", label: text.readAndWrite },
            { value: "read", label: text.readOnly },
          ]}
          defaultValue="write"
        />
        <RadioField<Values["days"]>
          name="days"
          label={text.tokenLifetime}
          options={[
            ...lifetimes.map((days) => ({
              value: days,
              label: text.days(days),
            })),
            { value: "never", label: text.neverExpires },
          ]}
          defaultValue={defaultDays}
        />
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.create}
        pendingLabel={text.creating}
        pending={pending}
      />
    </Form>
  )
}
