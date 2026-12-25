import { useRef } from "react"

import { getCompetitions } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { SelectField } from "@/components/select-field"
import { Button } from "@/components/ui/button"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

const competitionEvents = ["competition_changed"] as const

export type Choice = { id: string; name: string }

type Props = {
  teamId: string
  /** Null for every competition. */
  chosen: Choice | null
  onChoose: (competition: Choice | null) => void
}

/** Says when the team's competitions are not there, so that nobody takes every one for lack of others. */
export function ApiTokenCompetitionField({ teamId, chosen, onChoose }: Props) {
  const text = useText()
  const container = useRef<HTMLDivElement>(null)
  const { loaded, refresh, retry } = useLoaded(getCompetitions, teamId)
  useTeamEvents(teamId, competitionEvents, refresh)
  const competitions = loaded.state === "loaded" ? loaded.value : []
  const options = competitions.map(({ id, name }) => ({
    value: id as string | null,
    label: name,
  }))
  // A chosen one stays when it is gone, so that the choice does not change by itself.
  if (chosen && !competitions.some(({ id }) => id === chosen.id)) {
    options.push({
      value: chosen.id,
      label: text.noLongerAvailable(chosen.name),
    })
  }

  function retryFromField() {
    // The button is about to go.
    container.current?.focus()
    retry()
  }

  return (
    <div
      ref={container}
      tabIndex={-1}
      className="flex flex-col gap-2 outline-none"
    >
      <SelectField
        name="competition"
        label={text.tokenCompetition}
        options={[{ value: null, label: text.everyCompetition }, ...options]}
        value={chosen?.id ?? null}
        onChange={(id) =>
          onChoose(
            id === null
              ? null
              : (competitions.find((c) => c.id === id) ?? chosen)
          )
        }
      />
      {loaded.state === "loading" && (
        <p role="status" className="text-pretty text-muted-foreground">
          {text.loadingCompetitions}
        </p>
      )}
      {loaded.state === "failed" && (
        <div className="flex flex-col items-start gap-2">
          <FailureMessage
            failure={loaded.failure}
            operation={text.competitionsNotLoaded}
          />
          <Button
            variant="outline"
            className="border-input"
            onClick={retryFromField}
          >
            {text.retry}
          </Button>
        </div>
      )}
    </div>
  )
}
