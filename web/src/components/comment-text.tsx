import { useMemo } from "react"

import type { Comment } from "@/api"
import { Markdown } from "@/components/markdown"
import { useMemberNames } from "@/hooks/use-member-names"
import { MentionedNames } from "@/hooks/use-mentioned-names"

type Props = { comment: Comment; headingsBelow: number }

export function CommentText({ comment, headingsBelow }: Props) {
  const { mentioned } = comment
  const members = useMemberNames()
  const names = useMemo(
    () => mentioned.flatMap((id) => members.get(id) ?? []),
    [mentioned, members]
  )
  return (
    <MentionedNames value={names}>
      <Markdown headingsBelow={headingsBelow}>{comment.text}</Markdown>
    </MentionedNames>
  )
}
