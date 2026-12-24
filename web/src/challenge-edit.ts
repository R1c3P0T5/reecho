import type { ChallengeDetails } from "@/api"

export type Field = keyof ChallengeDetails

const fields: Field[] = [
  "name",
  "category",
  "points",
  "connection",
  "description",
]

/** Text as it is after a form and the server have handled it. */
function normalizedValue(details: ChallengeDetails, field: Field) {
  const value = details[field]
  if (typeof value !== "string") return value
  return field === "description" ? value.replace(/\r\n?/g, "\n") : value.trim()
}

/** The fields of `after` that differ from `before`. */
export function changesBetween(
  before: ChallengeDetails,
  after: ChallengeDetails
): Partial<ChallengeDetails> {
  const changed = fields.filter(
    (field) => normalizedValue(before, field) !== normalizedValue(after, field)
  )
  return Object.fromEntries(changed.map((field) => [field, after[field]]))
}

export const hasChanges = (before: ChallengeDetails, after: ChallengeDetails) =>
  Object.keys(changesBetween(before, after)).length > 0

/** What others changed while someone was editing. */
export type Conflict = {
  before: ChallengeDetails
  after: ChallengeDetails
  otherChanges: Field[]
  /** Those of their changes that the next save replaces. */
  replaced: Field[]
}

export function conflictOf(
  before: ChallengeDetails,
  after: ChallengeDetails,
  entered: ChallengeDetails
): Conflict {
  const ownChanges = changesBetween(before, entered)
  const otherChanges = Object.keys(changesBetween(before, after)) as Field[]
  const differing = changesBetween(after, entered)
  return {
    before,
    after,
    otherChanges,
    replaced: otherChanges.filter(
      (field) => field in ownChanges && field in differing
    ),
  }
}
