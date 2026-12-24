import { useState } from "react"

import type { Comment } from "@/api"
import { Byline } from "@/components/byline"
import { Markdown } from "@/components/markdown"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

const shownAtFirst = 3

const focus = (item: HTMLLIElement | null) => item?.focus()

type Props = {
  comments: Comment[]
  /** The level of the heading that they belong to. */
  headingsBelow: number
}

/** The last comments, and the earlier ones on request. */
export function Comments({ comments, headingsBelow }: Props) {
  const text = useText()
  /** The first comment, once someone asked for the earlier ones. */
  const [revealed, setRevealed] = useState<string>()
  // A button takes as much room as one comment.
  const isShort = comments.length <= shownAtFirst + 1
  const shown = revealed || isShort ? comments : comments.slice(-shownAtFirst)
  const hidden = comments.length - shown.length
  return (
    <>
      {hidden > 0 && (
        <Button
          variant="ghost"
          className="-ml-2.5"
          onClick={() => setRevealed(comments[0].id)}
        >
          {text.showOlderComments(hidden)}
        </Button>
      )}
      <ul className="flex flex-col gap-3">
        {shown.map(({ id, text, actor, at }) => (
          <li
            key={id}
            ref={id === revealed ? focus : undefined}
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
