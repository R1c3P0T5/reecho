import { type Announcement, getAnnouncements, RequestError } from "@/api"

const maxHeadlineCharacters = 100

/** The title of an announcement, or else its first line, which name it. */
export function headlineOf({ title, text }: Announcement) {
  const line = title || text.trim().split("\n", 1)[0].trim()
  const characters = [...line]
  return characters.length > maxHeadlineCharacters
    ? `${characters.slice(0, maxHeadlineCharacters - 1).join("")}…`
    : line
}

/** Reads one announcement. The server has no request for it, only for the list. */
export async function loadAnnouncement({ id, competition }: Announcement) {
  const { announcements } = await getAnnouncements(competition)
  const current = announcements.find((each) => each.id === id)
  if (!current) throw new RequestError(404, "not_found")
  return current
}
