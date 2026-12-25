import { decoded } from "@/decoded"
import type { PickedFile } from "@/uploads"

/** The name that browsers give to every picture without a file. */
const isUnnamedPicture = ({ name, type }: File) =>
  type.startsWith("image/") && /^image\.\w+$/.test(name)

/** A path, as file managers copy it. A web address is text of its own. */
const path = /^(file:|~?\/|[a-z]:\\|\\\\)/i

/** Whether the text is no more than the names or paths of the files, which a copied file can come with. */
export function onlyNamesFiles(text: string, picked: PickedFile[]) {
  const names = picked.map(({ file }) => file.name)
  const isName = (line: string) =>
    names.some(
      (name) =>
        line === name ||
        (path.test(line) &&
          [line, decoded(line)].some((each) =>
            each.replaceAll("\\", "/").endsWith(`/${name}`)
          ))
    )
  const lines = text.split(/[\r\n]+/).filter((line) => line.trim())
  return lines.length > 0 && lines.every((line) => isName(line.trim()))
}

/**
 * Tells the time by the clock of the user, as screenshot programs do.
 * The end is random, because team members can paste within one second.
 */
function screenshotName({ name }: File, now: Date) {
  const pad = (part: number) => String(part).padStart(2, "0")
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
  const extension = name.slice(name.lastIndexOf("."))
  const random = Math.random().toString(36).slice(2, 6)
  return `screenshot-${date.map(pad).join("")}-${time.map(pad).join("")}-${random}${extension}`
}

export function freeName(name: string, taken: Set<string>) {
  const dot = name.lastIndexOf(".")
  const end = dot > 0 ? dot : name.length
  let free = name
  for (let count = 2; taken.has(free); count++) {
    free = `${name.slice(0, end)}-${count}${name.slice(end)}`
  }
  return free
}

/** Renames files, so that none becomes a new version of a file that a text shows already. */
export function withFreeNames(
  picked: PickedFile[],
  takenNames: string[],
  now = new Date()
): PickedFile[] {
  const taken = new Set(takenNames)
  return picked.map(({ file, isFolder }) => {
    const wanted = isUnnamedPicture(file)
      ? screenshotName(file, now)
      : file.name.trim()
    const name = freeName(wanted, taken)
    taken.add(name)
    if (name === file.name) return { file, isFolder }
    return { file: new File([file], name, { type: file.type }), isFolder }
  })
}
