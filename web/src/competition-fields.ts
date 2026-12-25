import type { CompetitionInformation } from "@/api"
import { type CompetitionField, linkLines } from "@/edits"
import type { Text } from "@/i18n/en"
import { formatDateTime } from "@/i18n/format-date-time"
import type { Language } from "@/i18n/language"

export const competitionLabels = (
  text: Text
): Record<CompetitionField, string> => ({
  name: text.competitionName,
  handle: text.handle,
  starts_at: text.starts,
  ends_at: text.ends,
  format: text.format,
  team_size: text.teamSize,
  weight: text.weight,
  flag_format: text.flagFormat,
  website: text.website,
  ctftime_url: "CTFtime",
  links: text.moreLinks,
  description: text.competitionDescription,
})

/** Gives a field as a person reads it, null where it is empty. */
export function competitionValue(
  information: CompetitionInformation,
  field: CompetitionField,
  text: Text,
  language: Language
) {
  switch (field) {
    case "format":
      return information.format && text.formats[information.format]
    case "starts_at":
    case "ends_at": {
      const time = information[field]
      return time && formatDateTime(time, language)
    }
    case "links":
      return linkLines(information.links)
    default:
      return information[field]
  }
}
