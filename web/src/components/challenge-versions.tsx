import { HistoryIcon } from "lucide-react"
import { useState } from "react"

import type { FullChallenge } from "@/api"
import { Byline } from "@/components/byline"
import { FailureMessage } from "@/components/failure-message"
import { ReadingDialog } from "@/components/reading-dialog"
import { Button } from "@/components/ui/button"
import { VersionItem } from "@/components/version-item"
import { WhenLoaded } from "@/components/when-loaded"
import { useChallengeVersions } from "@/hooks/use-challenge-versions"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

/** Opens the list of the updates of a challenge. */
export function ChallengeVersions({ challenge }: { challenge: FullChallenge }) {
  const text = useText().challengeVersions
  const [open, setOpen] = useState(false)
  if (challenge.version === 1) return null
  return (
    <>
      <Button
        variant="ghost"
        className="-mx-2.5 tabular-nums"
        onClick={() => setOpen(true)}
      >
        <HistoryIcon data-icon="inline-start" />
        {text.updates(challenge.version - 1)}
      </Button>
      <ReadingDialog
        title={text.updatesOf(visibleText(challenge.name))}
        open={open}
        onOpenChange={setOpen}
      >
        <VersionItems challengeId={challenge.id} />
      </ReadingDialog>
    </>
  )
}

const focus = (button: HTMLButtonElement | null) => button?.focus()

/** The newest first, which is open. */
function VersionItems({ challengeId }: { challengeId: string }) {
  const text = useText()
  const { loaded, retry, loadOlder, pending, failure } = useChallengeVersions()
  /** The version to go on reading from, because the button moves away. */
  const [firstOlder, setFirstOlder] = useState<number>()
  return (
    <WhenLoaded loaded={loaded} onRetry={retry}>
      {({ versions, more }) => (
        <>
          <ol className="divide-y border-y">
            {versions.map((version, index) =>
              version.version === 1 ? (
                <li key={1} className="flex flex-col gap-1 py-3">
                  <p className="font-medium">
                    {text.challengeVersions.firstVersion}
                  </p>
                  <Byline actor={version.actor} at={version.at} />
                </li>
              ) : (
                <VersionItem
                  key={version.version}
                  ref={version.version === firstOlder ? focus : undefined}
                  challengeId={challengeId}
                  version={version}
                  isOpenAtFirst={index === 0}
                />
              )
            )}
          </ol>
          {failure && <FailureMessage failure={failure} />}
          {more && (
            <Button
              variant="ghost"
              className="-ml-2.5"
              aria-disabled={pending}
              onClick={async () => setFirstOlder(await loadOlder())}
            >
              {text.showOlder}
            </Button>
          )}
        </>
      )}
    </WhenLoaded>
  )
}
