import { useState } from "react"

import type { Comment, FullChallenge } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { CommentForm } from "@/components/comment-form"
import { Comments } from "@/components/comments"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { useCommenting } from "@/hooks/use-commenting"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  onComment: (text: string) => Promise<Comment>
}

/** The comments on the challenge itself. Those on a finding stay with the finding. */
export function Discussion({ challenge, onComment }: Props) {
  const text = useText()
  const [isWriting, setIsWriting] = useState(false)
  const { sent, send } = useCommenting(onComment, () => setIsWriting(false))
  return (
    <TitledSection title={text.discussion}>
      <div className="flex flex-col gap-3 pt-2">
        {challenge.comments.length > 0 ? (
          <Comments
            comments={challenge.comments}
            headingsBelow={2}
            commentToFocus={sent}
          />
        ) : (
          <p className="text-muted-foreground">{text.noComments}</p>
        )}
        <ChallengeFieldset>
          <Button
            variant="outline"
            className="border-input"
            aria-expanded={isWriting}
            onClick={() => setIsWriting(!isWriting)}
          >
            {text.comment}
          </Button>
        </ChallengeFieldset>
        {isWriting && (
          <CommentForm
            subject={challenge.id}
            headingsBelow={2}
            onSubmit={send}
          />
        )}
      </div>
    </TitledSection>
  )
}
