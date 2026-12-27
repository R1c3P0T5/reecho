import { normalizeEntered } from "@/local-date-time"

const pattern =
  /^((?:https?:\/\/)?(?:www\.)?ctftime\.org\/event\/)?([1-9]\d{0,8})(?![\w.])/i

/** Reads the event that a text names, by the address of its page or by its number alone. */
export function namedEvent(entered: string) {
  const text = normalizeEntered(entered)
  const [whole, address, number] = pattern.exec(text) ?? []
  if (!number || (!address && whole !== text)) return undefined
  return { number: Number(number), isAddress: address !== undefined }
}
