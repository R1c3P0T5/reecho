import { ChevronRightIcon } from "lucide-react"
import { useState } from "react"

import type { FullChallenge } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { type DeletedAttachment, DeletedFile } from "@/components/deleted-file"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  /** The file that the viewer has just deleted, until its row has the focus. */
  justDeleted: string | undefined
  onShown: () => void
  /** Asks for the challenge again, whose files are others now. */
  onChanged: () => Promise<void>
}

/** Folded away, and shown only when the team has a file of the challenge to restore. */
export function DeletedFiles({
  challenge,
  justDeleted,
  onShown,
  onChanged,
}: Props) {
  const text = useText().attachments.deletedFiles
  const [isOpen, setIsOpen] = useState(false)
  const [missed, setMissed] = useState<DeletedAttachment>()
  const deleted = challenge.attachments
    .flatMap(({ id, name, deletion }) =>
      deletion ? [{ id, name, deletion }] : []
    )
    .sort((a, b) => b.deletion.at.localeCompare(a.deletion.at))
  const hasNew = deleted.some(({ id }) => id === justDeleted)
  // The next deletion by someone else finds it closed.
  if (isOpen && deleted.length === 0) setIsOpen(false)
  // An action found the file no longer deleted, by being restored or by being gone.
  const current = challenge.attachments.find(({ id }) => id === missed?.id)

  async function showMissed(file: DeletedAttachment) {
    await onChanged()
    setMissed(file)
  }

  async function showChanged() {
    setMissed(undefined)
    await onChanged()
  }

  function keepOpen() {
    setIsOpen(true)
    onShown()
  }

  return (
    <>
      {missed && !current?.deletion && (
        <p role="alert" className="wrap-anywhere text-pretty">
          <UntrustedText>
            {current ? text.restored(missed.name) : text.gone(missed.name)}
          </UntrustedText>
        </p>
      )}
      {deleted.length > 0 && (
        <details
          open={isOpen || hasNew}
          onToggle={(event) => setIsOpen(event.currentTarget.open)}
          className="group/deleted pt-2"
        >
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10 [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon
              aria-hidden="true"
              className="size-4 group-open/deleted:rotate-90"
            />
            {text.title}
            <span className="tabular-nums">{deleted.length}</span>
          </summary>
          <ChallengeFieldset>
            <ul aria-label={text.title} className="divide-y">
              {deleted.map((file) => (
                <DeletedFile
                  key={file.id}
                  file={file}
                  isNew={file.id === justDeleted}
                  onShown={keepOpen}
                  onRestored={showChanged}
                  onGone={showMissed}
                />
              ))}
            </ul>
          </ChallengeFieldset>
        </details>
      )}
    </>
  )
}
