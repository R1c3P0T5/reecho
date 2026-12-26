import { CircleCheckIcon, RotateCcwIcon } from "lucide-react"

import type { FullChallenge, WriteupCompletion } from "@/api"
import { Byline } from "@/components/byline"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FailureMessage } from "@/components/failure-message"
import { PendingButton } from "@/components/pending-button"
import { useLateReport } from "@/hooks/use-late-failure"
import { useSubmit } from "@/hooks/use-submit"
import { useTakeLostFocus } from "@/hooks/use-take-lost-focus"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  completion: WriteupCompletion
  onReopen: () => Promise<void>
}

/** Who marked the writeup as complete, and the way back. */
export function CompletedWriteup({ challenge, completion, onReopen }: Props) {
  const text = useText()
  const report = useLateReport(challenge)
  const button = useTakeLostFocus<HTMLButtonElement>()
  const { submit, failure, pending } = useSubmit<void>(async () => {
    await report(onReopen())
  })
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <p className="flex items-center gap-1.5 font-medium">
            <CircleCheckIcon aria-hidden="true" className="size-4 shrink-0" />
            {text.writeup.complete}
          </p>
          <Byline
            actor={{ user: completion.user, client: null }}
            at={completion.at}
            hasMemberCard
          />
        </div>
        <ChallengeFieldset>
          <PendingButton
            ref={button}
            variant="outline"
            className="border-input max-md:min-h-10"
            icon={RotateCcwIcon}
            label={text.writeup.reopen}
            pendingLabel={text.writeup.reopening}
            pending={pending}
            onClick={() => submit()}
          />
        </ChallengeFieldset>
      </div>
      {failure && <FailureMessage failure={failure} />}
    </div>
  )
}
