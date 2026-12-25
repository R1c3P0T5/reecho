import { cn } from "cn"
import { useState } from "react"
import { useLocation } from "react-router"

import type { Comment } from "@/api"
import { Byline } from "@/components/byline"
import { CommentText } from "@/components/comment-text"
import { Button } from "@/components/ui/button"
import { commentElementId } from "@/findings"
import { useLinkedComment } from "@/hooks/use-linked-comment"
import { useText } from "@/i18n/language"

const shownAtFirst = 3

const focus = (item: HTMLLIElement | null) => item?.focus()

type Props = {
  comments: Comment[]
  /** The level of the heading that they belong to. */
  headingsBelow: number
  commentToFocus?: string
}

/** The last comments, and the earlier ones on request. */
export function Comments({ comments, headingsBelow, commentToFocus }: Props) {
  const text = useText()
  // A button takes as much room as one comment.
  const isShort = comments.length <= shownAtFirst + 1
  /** Stays when new comments arrive, so that none leaves while someone reads it. */
  const [hidden, setHidden] = useState(
    isShort ? 0 : comments.length - shownAtFirst
  )
  /** The first comment, once someone asked for the earlier ones. */
  const [revealed, setRevealed] = useState<string>()
  // A link can name one of the earlier ones.
  const isLinked = useLinkedComment(comments)
  const { hash } = useLocation()
  if (isLinked && hidden > 0) setHidden(0)
  return (
    <>
      {hidden > 0 && (
        <Button
          variant="ghost"
          className="-ml-2.5"
          onClick={() => {
            setHidden(0)
            setRevealed(comments[0].id)
          }}
        >
          {text.showOlderComments(hidden)}
        </Button>
      )}
      <ul className="flex flex-col gap-3">
        {comments.slice(hidden).map((comment) => (
          <li
            key={comment.id}
            id={commentElementId(comment.id)}
            ref={
              comment.id === commentToFocus || comment.id === revealed
                ? focus
                : undefined
            }
            tabIndex={-1}
            className={cn(
              "rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
              // Focus that follows a click shows no ring.
              hash === `#${commentElementId(comment.id)}` &&
                "outline-1 outline-foreground outline-offset-4 outline-solid"
            )}
          >
            <Byline actor={comment.actor} at={comment.at} hasMemberCard />
            <CommentText comment={comment} headingsBelow={headingsBelow} />
          </li>
        ))}
      </ul>
    </>
  )
}
