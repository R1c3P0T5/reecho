import { formatList } from "@/i18n/format-list"

export const challengeVersionsEn = {
  updates: (count: number) => (count === 1 ? "1 update" : `${count} updates`),
  sinceSeen: "Updated since you last looked",
  gotIt: "Got it",
  updatesOf: (name: string) => `Updates to ${name}`,
  list: (items: string[]) => items.join(", "),
  inSentence: (items: string[]) => formatList(items, "en"),
  firstVersion: "First version",
  noDifference: "Nothing differs any more.",
  added: "Added",
  removed: "Removed",
  replaced: "Replaced",
  nowStored: "Now available",
  notStored: "Not downloaded yet",
  hintCost: "Cost",
  /** On a finding that is older than the changes. */
  writtenBefore: (fields: string) => `Changed since written: ${fields}`,
  /** The fields as parts of a sentence. */
  fields: {
    name: "the name",
    category: "the category",
    author: "the author",
    description: "the description",
    connection: "the connection",
    hints: "the hints",
    files: "the files",
  },
  files: (count: number) => `${count} files`,
}
