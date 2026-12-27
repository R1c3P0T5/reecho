import type { CompetitionInformation, CTFtimeValues } from "@/api"
import { competitionLabels } from "@/competition-fields"
import type { CTFtimeChoice } from "@/components/ctftime-choices"
import type { Text } from "@/i18n/en"
import { writeDateTime } from "@/local-date-time"

/** The name in the form of each field that CTFtime has. */
const inputNames: Record<keyof CTFtimeValues, string> = {
  name: "name",
  starts_at: "starts",
  ends_at: "ends",
  format: "format",
  website: "website",
  ctftime_url: "ctftime",
  weight: "weight",
  description: "description",
}

/** Writes a value as the form holds it. */
function writeInput(field: keyof CTFtimeValues, event: CTFtimeValues) {
  const value = event[field]
  if (value === null || value === "") return ""
  if (field === "starts_at" || field === "ends_at") {
    return writeDateTime(new Date(value))
  }
  return String(value)
}

/** The offered values that the form does not have. */
export function ctftimeChoices(
  event: CTFtimeValues,
  entered: FormData,
  text: Text
): CTFtimeChoice[] {
  const labels = competitionLabels(text)
  const read = (field: keyof CompetitionInformation, value: string) =>
    field === "format" && value
      ? text.formats[value as Exclude<CompetitionInformation["format"], "">]
      : value.replace(/\s+/g, " ")
  return (Object.keys(inputNames) as (keyof CTFtimeValues)[]).flatMap(
    (field) => {
      const offered = writeInput(field, event)
      const current = String(entered.get(inputNames[field]) ?? "")
        .replace(/\r\n?/g, "\n")
        .trim()
      if (!offered || offered === current) return []
      return {
        field,
        label: labels[field],
        current: read(field, current),
        offered: read(field, offered),
      }
    }
  )
}
