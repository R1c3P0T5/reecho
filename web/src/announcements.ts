import type { Announcement } from "@/api"

const maxHeadlineCharacters = 100

/** The title of an announcement, or else its first line, which name it. */
export function headlineOf({ title, text }: Announcement) {
  const line = title || text.trim().split("\n", 1)[0].trim()
  const characters = [...line]
  return characters.length > maxHeadlineCharacters
    ? `${characters.slice(0, maxHeadlineCharacters - 1).join("")}…`
    : line
}
