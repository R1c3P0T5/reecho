import { useMemo } from "react"

import { MentionedText } from "@/components/mentioned-text"
import { useMemberNames } from "@/hooks/use-member-names"
import { MentionedNames } from "@/hooks/use-mentioned-names"
import { visibleText } from "@/visible-text"

/** The note of a state, with the members that it names marked, and links to the findings. */
export function StateNoteText({ children }: { children: string }) {
  const members = useMemberNames()
  // An unchanged note keeps its names over later moves, whose events leave them out.
  const names = useMemo(() => [...members.values()], [members])
  return (
    <bdi>
      <MentionedNames value={names}>
        <MentionedText>{visibleText(children)}</MentionedText>
      </MentionedNames>
    </bdi>
  )
}
