const pattern = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})\s+(\d{1,2}):(\d{2})$/

const twoDigits = (value: number) => String(value).padStart(2, "0")

/** Turns the full-width digits and colons of Chinese input methods into plain ones. */
export const normalizeEntered = (text: string) => text.normalize("NFKC").trim()

/** Writes a time as "2026-12-24 18:00" in the browser's time zone. */
export function writeDateTime(date: Date) {
  const year = String(date.getFullYear()).padStart(4, "0")
  const month = twoDigits(date.getMonth() + 1)
  const day = twoDigits(date.getDate())
  const time = `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
  return `${year}-${month}-${day} ${time}`
}

/** Reads what writeDateTime() writes. Unset for a time that does not exist. */
export function readDateTime(text: string) {
  const parts = pattern.exec(normalizeEntered(text))
  if (!parts) return undefined
  const [year, month, day, hour, minute] = parts.slice(1).map(Number)
  const date = new Date(year, month - 1, day, hour, minute)
  // Date turns February 30 into March 2, and year 26 into 1926.
  const exists =
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day &&
    date.getHours() === hour &&
    date.getMinutes() === minute
  // The server takes years of four digits, in UTC.
  return exists && date.getUTCFullYear() <= 9999 ? date : undefined
}

/** Gives the time for the server. An unchanged one stays exact: its text lacks the seconds and the UTC offset. */
export function toServerTime(entered = "", original: string | null = null) {
  if (original && entered === writeDateTime(new Date(original))) return original
  return readDateTime(entered)?.toISOString() ?? null
}

/** Puts a date in front of the time that the text ends with. */
export function replaceDate(text: string, date: Date) {
  const time = /\d{1,2}:\d{2}$/.exec(normalizeEntered(text))?.[0] ?? "00:00"
  return writeDateTime(date).replace(/\S+$/, time)
}
