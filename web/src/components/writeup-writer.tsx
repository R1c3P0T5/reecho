import { useState } from "react"

import type { RequestError, WriteupAuthor } from "@/api"
import { FailureMessage } from "@/components/failure-message"
import { Button } from "@/components/ui/button"
import { WriteupAuthorMenu } from "@/components/writeup-author-menu"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  challengeName: string
  /** Null for nobody. */
  writer: WriteupAuthor | null
  onName: (userId: string) => Promise<void>
  /** Fails when somebody else has been named meanwhile. */
  onTake: (userId: string) => Promise<void>
  onReset: () => Promise<void>
}

/** Who writes a writeup, with the ways to change that. */
export function WriteupWriter({
  challengeName,
  writer,
  onName,
  onTake,
  onReset,
}: Props) {
  const text = useText().writeup.list
  const { id: viewerId } = useViewer()
  const [failure, setFailure] = useState<RequestError>()

  async function change(request: () => Promise<void>) {
    setFailure(undefined)
    try {
      await request()
    } catch (error) {
      setFailure(error as RequestError)
    }
  }

  return (
    // Above the link, which covers the row.
    <div className="relative z-10 flex max-w-full shrink-0 flex-wrap items-center gap-x-2 @4xl:-ml-1.5">
      <span
        className="supporting-text text-muted-foreground @4xl:hidden"
        aria-hidden="true"
      >
        {text.writer}
      </span>
      <WriteupAuthorMenu
        challengeName={challengeName}
        writer={writer}
        onName={(userId) => change(() => onName(userId))}
        onReset={() => change(onReset)}
      />
      {!writer && (
        <Button
          variant="ghost"
          size="sm"
          data-control="assign"
          aria-label={text.assignToMeOf(visibleText(challengeName))}
          className="max-md:min-h-10"
          onClick={() => change(() => onTake(viewerId))}
        >
          {text.assignToMe}
        </Button>
      )}
      {failure && (
        <FailureMessage failure={failure} operation={text.writerNotChanged} />
      )}
    </div>
  )
}
