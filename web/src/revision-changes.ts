import type { ChallengeRevision, Hint, RevisionFile } from "@/api"

export type FileChange = {
  file: RevisionFile
  kind: "added" | "removed" | "replaced" | "nowStored" | "notStored"
  /** The size before, where both are known. */
  sizeBefore: number | null
}

export type HintChange = { id: string; before?: Hint; after?: Hint }

const idsOf = <Item, Id>(
  before: Item[],
  after: Item[],
  id: (item: Item) => Id
) => [...new Set([...after, ...before].map(id))]

function fileChanges(before: RevisionFile[], after: RevisionFile[]) {
  return idsOf(before, after, (file) => file.attachment).flatMap(
    (id): FileChange[] => {
      const old = before.find(({ attachment }) => attachment === id)
      const file = after.find(({ attachment }) => attachment === id)
      if (!file)
        return old ? [{ file: old, kind: "removed", sizeBefore: null }] : []
      if (!old) return [{ file, kind: "added", sizeBefore: null }]
      if (old.sha256 === file.sha256) return []
      if (file.sha256 === null)
        return [{ file, kind: "notStored", sizeBefore: null }]
      const kind = old.sha256 === null ? "nowStored" : "replaced"
      return [{ file, kind, sizeBefore: old.size }]
    }
  )
}

/** Content that appears comes from an unlock by the team, not from a change. */
function isSameHint(before: Hint, after: Hint) {
  const isSameContent =
    before.content === after.content ||
    before.content === null ||
    after.content === null
  return (
    isSameContent && before.title === after.title && before.cost === after.cost
  )
}

function hintChanges(before: Hint[], after: Hint[]) {
  return idsOf(before, after, (hint) => hint.id).flatMap((id): HintChange[] => {
    const old = before.find((hint) => hint.id === id)
    const hint = after.find((hint) => hint.id === id)
    return old && hint && isSameHint(old, hint)
      ? []
      : [{ id, before: old, after: hint }]
  })
}

const textFields = [
  "connection",
  "description",
  "name",
  "category",
  "author",
] as const

/** What differs between two versions of a challenge. */
export function revisionChanges(
  before: ChallengeRevision,
  after: ChallengeRevision
) {
  return {
    texts: textFields.filter((field) => before[field] !== after[field]),
    files: fileChanges(before.files, after.files),
    hints: hintChanges(before.hints, after.hints),
  }
}

export type RevisionChanges = ReturnType<typeof revisionChanges>

/** Named as the versions of a challenge name them. */
export const changedFieldsOf = ({ texts, files, hints }: RevisionChanges) => [
  ...files.map(({ file }) => `file:${file.name}`),
  ...texts,
  ...(hints.length > 0 ? ["hints"] : []),
]
