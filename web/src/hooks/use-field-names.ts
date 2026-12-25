import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

const namedFields = [
  "name",
  "category",
  "author",
  "description",
  "connection",
  "hints",
  "files",
] as const
type NamedField = (typeof namedFields)[number]

const filePrefix = "file:"
const isFile = (field: string) => field.startsWith(filePrefix)
const fileName = (field: string) => visibleText(field.slice(filePrefix.length))

/** Puts the changed fields of a version into words. */
export function useFieldNames() {
  const text = useText()
  const named = (fields: string[], names: Record<NamedField, string>) =>
    namedFields
      .filter((name) => fields.includes(name))
      .map((name) => names[name])
  return {
    /** Names every file. */
    label: (fields: string[]) =>
      text.challengeVersions.list([
        ...fields.filter(isFile).map(fileName),
        ...named(fields, text),
      ]),
    /** Goes inside a sentence and counts the files. */
    phrase: (fields: string[]) => {
      const { files: count, fields: names, inSentence } = text.challengeVersions
      const files = fields.filter(isFile)
      return inSentence([
        ...(files.length > 1 ? [count(files.length)] : files.map(fileName)),
        ...named(fields, names),
      ])
    },
  }
}
