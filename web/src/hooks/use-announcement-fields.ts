import { useState } from "react"

import type { AnnouncementDetails, BoardChallenge } from "@/api"
import { namedChallenges } from "@/named-challenges"

/** The fields of an announcement, linked to the challenges that they name except where the user decided otherwise. */
export function useAnnouncementFields(
  challenges: readonly BoardChallenge[],
  initial: AnnouncementDetails
) {
  const namedIn = (title: string, text: string) =>
    namedChallenges(`${title}\n${text}`, challenges)
  const [title, setTitle] = useState(initial.title)
  const [text, setText] = useState(initial.text)
  const [added, setAdded] = useState(initial.challenges)
  const [removed, setRemoved] = useState(() =>
    namedIn(initial.title, initial.text).filter(
      (id) => !initial.challenges.includes(id)
    )
  )
  const named = namedIn(title, text)
  const linked = challenges
    .map(({ id }) => id)
    .filter(
      (id) =>
        !removed.includes(id) && (added.includes(id) || named.includes(id))
    )

  function choose(ids: string[]) {
    setAdded(ids)
    setRemoved(
      [...new Set([...removed, ...linked])].filter((id) => !ids.includes(id))
    )
  }

  const details: AnnouncementDetails = { title, text, challenges: linked }
  return { details, setTitle, setText, choose }
}
