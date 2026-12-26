import { PencilIcon } from "lucide-react"
import type { Ref } from "react"

import type { FullChallenge, Writeup } from "@/api"
import { Byline } from "@/components/byline"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { CompletedWriteup } from "@/components/completed-writeup"
import { CopyMarkdown } from "@/components/copy-markdown"
import { MarkWriteupComplete } from "@/components/mark-writeup-complete"
import { Markdown } from "@/components/markdown"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  writeup: Writeup
  onMarkComplete: () => Promise<void>
  onReopen: () => Promise<void>
  onEdit: () => void
  /** Set when the button takes the focus back from the editor. */
  editButton?: Ref<HTMLButtonElement>
}

/** The current text of a writeup, to read. */
export function WriteupReading({
  challenge,
  writeup,
  onMarkComplete,
  onReopen,
  onEdit,
  editButton,
}: Props) {
  const text = useText()
  const { actor, at, version, completed } = writeup
  const edit = (
    <ChallengeFieldset>
      <Button
        ref={editButton}
        variant="outline"
        size="lg"
        className="border-input max-md:min-h-10"
        onClick={onEdit}
      >
        <PencilIcon data-icon="inline-start" />
        {actor ? text.edit : text.writeup.write}
      </Button>
    </ChallengeFieldset>
  )
  if (!actor || !at) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">{text.writeup.none}</p>
        {edit}
      </div>
    )
  }
  return (
    <article className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <Byline actor={actor} at={at}>
          <span>{text.writeup.version(version)}</span>
        </Byline>
        <div className="flex flex-wrap items-start gap-2">
          <CopyMarkdown markdown={writeup.text} />
          {edit}
          {!completed && (
            <MarkWriteupComplete
              challenge={challenge}
              onMark={onMarkComplete}
            />
          )}
        </div>
      </div>
      {completed && (
        <CompletedWriteup
          challenge={challenge}
          completion={completed}
          onReopen={onReopen}
        />
      )}
      <Markdown variant="document" headingsBelow={1}>
        {writeup.text}
      </Markdown>
    </article>
  )
}
