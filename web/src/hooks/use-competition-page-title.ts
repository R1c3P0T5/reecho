import { useLocation } from "react-router"

import { useText } from "@/i18n/language"

/** The heading of the page of a competition that the path names. Unset for other paths. */
export function useCompetitionPageTitle() {
  const text = useText()
  const { pathname } = useLocation()
  const titles = new Map([
    ["", text.board],
    ["dashboard", text.dashboard.title],
    ["announcements", text.announcements.title],
    ["writeups", text.writeup.list.title],
    ["information", text.competitionInformation],
    ["connection", text.ctfd.title],
  ])
  const match = /\/competitions\/[^/]+(?:\/([^/]*))?/.exec(pathname)
  return match ? titles.get(match[1] ?? "") : undefined
}
