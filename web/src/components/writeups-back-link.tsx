import { useNavigate } from "react-router"

import { competitionPath } from "@/competition-path"
import { BackLink } from "@/components/back-link"
import { useCompetition } from "@/hooks/use-competition"
import { useText } from "@/i18n/language"
import { historyIndex, type ListOrigin } from "@/writeup-list-origin"

/** Leads back to the list of writeups, with its filter and scroll position. */
export function WriteupsBackLink({ list }: { list: ListOrigin }) {
  const text = useText().writeup.list
  const { competition } = useCompetition()
  const navigate = useNavigate()
  return (
    <BackLink
      to={{
        pathname: competitionPath(competition, "writeups"),
        search: list.search,
      }}
      onClick={(event) => {
        // A click that opens a new tab keeps doing so.
        const isPlain = !(event.metaKey || event.ctrlKey || event.shiftKey)
        if (list.index === undefined || !isPlain) return
        // Back, not a new visit: only that gives the scroll position back.
        event.preventDefault()
        navigate(list.index - historyIndex())
      }}
    >
      {text.title}
    </BackLink>
  )
}
