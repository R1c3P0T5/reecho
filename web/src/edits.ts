import type {
  AnnouncementDetails,
  ChallengeDetails,
  CompetitionInformation,
  CompetitionLink,
  FindingDetails,
  WriteupDetails,
} from "@/api"

/** Gives each field that a form edits as it is after the form and the server have handled it. */
export type Fields<Details> = {
  [Field in keyof Details]: (value: Details[Field]) => string | number | null
}

const trimmed = (value: string) => value.trim()
const withPlainLineEnds = (value: string) => value.replace(/\r\n?/g, "\n")
const timeOf = (time: string | null) => time && Date.parse(time)

/** Gives each link a line of its own. */
export const linkLines = (links: CompetitionLink[]) =>
  links.map(({ label, url }) => `${label.trim()}  ${url.trim()}`).join("\n")

export type ChallengeField = keyof ChallengeDetails

export const challengeFields: Fields<ChallengeDetails> = {
  name: trimmed,
  category: trimmed,
  author: trimmed,
  points: (points) => points,
  connection: trimmed,
  description: withPlainLineEnds,
}

export const findingFields: Fields<FindingDetails> = {
  title: trimmed,
  body: withPlainLineEnds,
  based_on: (numbers) => numbers.toSorted((a, b) => a - b).join(),
}

export const writeupFields: Fields<WriteupDetails> = {
  text: withPlainLineEnds,
}

export const announcementFields: Fields<AnnouncementDetails> = {
  title: trimmed,
  text: withPlainLineEnds,
  challenges: (ids) => ids.toSorted().join(),
}

export type CompetitionField = keyof CompetitionInformation

export const competitionFields: Fields<CompetitionInformation> = {
  name: trimmed,
  handle: trimmed,
  starts_at: timeOf,
  ends_at: timeOf,
  format: (format) => format,
  team_size: (size) => size,
  weight: (weight) => weight,
  flag_format: trimmed,
  website: trimmed,
  ctftime_url: trimmed,
  links: linkLines,
  description: withPlainLineEnds,
}

export const namesOf = <Details>(fields: Fields<Details>) =>
  Object.keys(fields) as (keyof Details)[]

/** The fields of `after` that differ from `before`. */
export function changesBetween<Details>(
  fields: Fields<Details>,
  before: Details,
  after: Details
): Partial<Details> {
  const changes: Partial<Details> = {}
  for (const name of namesOf(fields)) {
    const normalize = fields[name]
    if (normalize(before[name]) !== normalize(after[name])) {
      changes[name] = after[name]
    }
  }
  return changes
}

export const hasChanges = <Details>(
  fields: Fields<Details>,
  before: Details,
  after: Details
) => Object.keys(changesBetween(fields, before, after)).length > 0

/** What others changed while someone was editing. */
export type Conflict<Details> = {
  before: Details
  after: Details
  otherChanges: (keyof Details)[]
  /** Those of their changes that the next save replaces. */
  replaced: (keyof Details)[]
}

export function conflictOf<Details>(
  fields: Fields<Details>,
  before: Details,
  after: Details,
  entered: Details
): Conflict<Details> {
  const ownChanges = changesBetween(fields, before, entered)
  const otherChanges = changesBetween(fields, before, after)
  const differing = changesBetween(fields, after, entered)
  const changed = namesOf(fields).filter((name) => name in otherChanges)
  return {
    before,
    after,
    otherChanges: changed,
    replaced: changed.filter((name) => name in ownChanges && name in differing),
  }
}
