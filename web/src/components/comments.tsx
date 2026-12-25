import { useState } from "react"

import type { Comment } from "@/api"
import { Byline } from "@/components/byline"
import { Markdown } from "@/components/markdown"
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
        {comments.slice(hidden).map(({ id, text, actor, at }) => (
          <li
            key={id}
            id={commentElementId(id)}
            ref={id === commentToFocus || id === revealed ? focus : undefined}
            tabIndex={-1}
            className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Byline actor={actor} at={at} />
            <Markdown headingsBelow={headingsBelow}>{text}</Markdown>
          </li>
        ))}
      </ul>
    </>
  )
}
