import { useState } from "react"

import type { CompetitionDetails } from "@/api"
import { competitionPath } from "@/competition-path"
import { DateTimeField } from "@/components/date-time-field"
import { HandleField } from "@/components/handle-field"
import { NameField } from "@/components/name-field"
import { isHandle } from "@/handle"
import { useText } from "@/i18n/language"
import { toServerTime } from "@/local-date-time"

export type BasicValues = {
  name: string
  handle: string
  starts: string
  ends: string
}

/** The field of each error code. */
export const basicFieldOfCode = {
  invalid_title: "name",
  invalid_handle: "handle",
  handle_taken: "handle",
  invalid_times: "ends",
}

export const readBasics = (
  { name, handle, starts, ends }: BasicValues,
  details?: CompetitionDetails
): CompetitionDetails => ({
  name,
  handle,
  starts_at: toServerTime(starts, details?.starts_at),
  ends_at: toServerTime(ends, details?.ends_at),
})

function suggestHandle(name: string) {
  const handle = name
    .toLowerCase()
    .replace(/[^\w.]+/g, "-")
    .replace(/^-/, "")
    .slice(0, 32)
    .replace(/-$/, "")
  return isHandle(handle) ? handle : ""
}

type Props = {
  teamId: string
  /** Unset for a new competition. */
  details?: CompetitionDetails
}

/** A new key makes a field start again from the details. */
type FieldKeys = { name?: string; starts_at?: string; ends_at?: string }

/** What every competition has, as a new one starts. */
export function CompetitionBasicFields({
  teamId,
  offered,
}: {
  teamId: string
  offered?: Pick<CompetitionDetails, "name" | "starts_at" | "ends_at">
}) {
  return (
    <>
      <CompetitionNameFields teamId={teamId} offeredName={offered?.name} />
      <CompetitionTimeFields details={offered} />
    </>
  )
}

/** The name and the ID. A new competition gets an ID from its name. */
export function CompetitionNameFields({
  teamId,
  details,
  keys,
  offeredName,
}: Props & { keys?: FieldKeys; offeredName?: string }) {
  const text = useText()
  const [name, setName] = useState(offeredName ?? "")
  const [enteredHandle, setEnteredHandle] = useState(details?.handle)
  const handle = enteredHandle ?? suggestHandle(name)
  const describeUrl = details ? text.changedCompetitionUrl : text.competitionUrl
  // By ID once the user is no longer in the team.
  const path = competitionPath({ id: "", team: teamId, handle })

  return (
    <>
      <NameField
        key={keys?.name}
        label={text.competitionName}
        missing={text.competitionNameMissing}
        defaultValue={details?.name ?? offeredName}
        onChange={setName}
      />
      <HandleField
        handle={handle}
        hint={
          isHandle(handle) && path.startsWith("/teams/")
            ? describeUrl(path)
            : text.handleRule
        }
        onChange={setEnteredHandle}
      />
    </>
  )
}

export function CompetitionTimeFields({
  details,
  keys,
}: {
  details?: Partial<Pick<CompetitionDetails, "starts_at" | "ends_at">>
  keys?: FieldKeys
}) {
  const text = useText()

  function validateEnd(ends: string, { starts }: Partial<BasicValues>) {
    const start = toServerTime(starts, details?.starts_at)
    const end = toServerTime(ends, details?.ends_at)
    const valid = !start || !end || Date.parse(start) < Date.parse(end)
    return valid ? null : text.errors.invalid_times
  }

  return (
    <>
      <div className="@container">
        <div className="grid items-start gap-4 @md:grid-cols-2">
          <DateTimeField
            key={keys?.starts_at}
            name="starts"
            label={text.starts}
            defaultValue={details?.starts_at ?? null}
          />
          <DateTimeField
            key={keys?.ends_at}
            name="ends"
            label={text.ends}
            defaultValue={details?.ends_at ?? null}
            validate={validateEnd}
          />
        </div>
      </div>
      <p className="text-pretty text-muted-foreground">
        {text.timesHint(Intl.DateTimeFormat().resolvedOptions().timeZone)}
      </p>
    </>
  )
}
