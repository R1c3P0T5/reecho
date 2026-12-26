import { useId, useState } from "react"

import type { Comment, FullChallenge } from "@/api"
import { CommentForm } from "@/components/comment-form"
import { Comments } from "@/components/comments"
import { useCommenting } from "@/hooks/use-commenting"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  onComment: (text: string) => Promise<Comment>
}

/** The comments on the challenge itself. Those on a finding stay with the finding. */
export function Discussion({ challenge, onComment }: Props) {
  const text = useText()
  const headingId = useId()
  /** Counts the comments that this form has sent, to empty it after each. */
  const [sentCount, setSentCount] = useState(0)
  const { sent, send } = useCommenting(onComment)
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="sr-only">
        {text.discussion}
      </h2>
      <div className="flex flex-col gap-6">
        {challenge.comments.length > 0 ? (
          <Comments
            comments={challenge.comments}
            headingsBelow={2}
            commentToFocus={sent}
          />
        ) : (
          <p className="text-muted-foreground">{text.noComments}</p>
        )}
        <CommentForm
          key={sentCount}
          challenge={challenge}
          headingsBelow={2}
          onSubmit={send}
          onSent={() => setSentCount((count) => count + 1)}
        />
      </div>
    </section>
  )
}
