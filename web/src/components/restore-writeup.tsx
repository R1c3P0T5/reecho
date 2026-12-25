import { Undo2Icon } from "lucide-react"
import type { FullChallenge } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { useIsMounted } from "@/hooks/use-is-mounted"
import { useLateReport } from "@/hooks/use-late-failure"
import { useSubmit } from "@/hooks/use-submit"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  /** Saves the earlier text as a new version. */
  onRestore: () => Promise<void>
  onRestored: () => void
  /** Another has saved since the page asked. */
  onStale: () => void
}

export function RestoreWriteup({
  challenge,
  onRestore,
  onRestored,
  onStale,
}: Props) {
  const text = useText()
  const report = useLateReport(challenge)
  const isMounted = useIsMounted()
  const { submit, failure, pending } = useSubmit<void>(async () => {
    try {
      await report(onRestore())
      // Someone who has left is not brought back.
      if (isMounted.current) onRestored()
    } catch (error) {
      onStale()
      throw error
    }
  })
  return (
    <div className="flex flex-col items-end gap-2">
      <ChallengeFieldset>
        <PendingButton
          variant="outline"
          className="border-input max-md:min-h-10"
          icon={Undo2Icon}
          label={text.writeup.restore}
          pendingLabel={text.writeup.restoring}
          pending={pending}
          onClick={() => submit()}
        />
      </ChallengeFieldset>
      {failure?.code === "version_conflict" ? (
        <p role="alert" className="text-destructive">
          {text.writeup.notRestored}
        </p>
      ) : (
        failure && <FailureMessage failure={failure} />
      )}
    </div>
  )
}
