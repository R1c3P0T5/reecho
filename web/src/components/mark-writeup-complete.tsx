import { CheckIcon } from "lucide-react"

import type { FullChallenge } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { useLateReport } from "@/hooks/use-late-failure"
import { useSubmit } from "@/hooks/use-submit"
import { useTakeLostFocus } from "@/hooks/use-take-lost-focus"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  /** Marks the version that the page shows. */
  onMark: () => Promise<void>
}

export function MarkWriteupComplete({ challenge, onMark }: Props) {
  const text = useText()
  const report = useLateReport(challenge)
  const button = useTakeLostFocus<HTMLButtonElement>()
  const { submit, failure, pending } = useSubmit<void>(async () => {
    await report(onMark())
  })
  return (
    <>
      <ChallengeFieldset>
        <PendingButton
          ref={button}
          className="max-md:min-h-10"
          icon={CheckIcon}
          label={text.writeup.markComplete}
          pendingLabel={text.writeup.markingComplete}
          pending={pending}
          onClick={() => submit()}
        />
      </ChallengeFieldset>
      {failure && (
        // Takes a line of its own, and does not widen the row of the buttons.
        <div className="w-0 min-w-full">
          {failure.code === "version_conflict" ? (
            <p role="alert" className="text-destructive">
              {text.writeup.notMarked}
            </p>
          ) : (
            <FailureMessage failure={failure} />
          )}
        </div>
      )}
    </>
  )
}
