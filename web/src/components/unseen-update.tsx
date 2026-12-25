import { useId, useRef } from "react"

import type { ChallengeVersion, FullChallenge } from "@/api"
import { unseenRange } from "@/challenge-versions"
import { Byline } from "@/components/byline"
import { FailureMessage } from "@/components/failure-message"
import { RevisionComparison } from "@/components/revision-comparison"
import { Button } from "@/components/ui/button"
import { useChallengeVersions } from "@/hooks/use-challenge-versions"
import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"
import { type Revisions, useRevisions } from "@/hooks/use-revisions"
import { useSeenVersion } from "@/hooks/use-seen-version"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"
import { changedFieldsOf, revisionChanges } from "@/revision-changes"

/** What others changed in a challenge since the user last looked, until they put it away. */
export function UnseenUpdate({ challenge }: { challenge: FullChallenge }) {
  const viewer = useViewer()
  const { seen, markSeen } = useSeenVersion(challenge)
  const { loaded } = useChallengeVersions()
  if (challenge.version === 1 || loaded.state === "loading") return null
  const versions = loaded.state === "loaded" ? loaded.value.versions : []
  const range = unseenRange(versions, seen, viewer.id, challenge.version)
  if (!range) return null
  return (
    <ChangesBetween
      challengeId={challenge.id}
      {...range}
      versions={versions}
      onSeen={markSeen}
    />
  )
}

type ChangesBetweenProps = {
  challengeId: string
  from: number
  to: number
  versions: ChallengeVersion[]
  onSeen: (version: number) => void
}

function ChangesBetween({
  challengeId,
  from,
  to,
  versions,
  onSeen,
}: ChangesBetweenProps) {
  const text = useText()
  const { loaded, retry } = useRevisions(challengeId, from, to)
  if (loaded.state === "loading") return null
  if (loaded.state === "failed") {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <FailureMessage
          failure={loaded.failure}
          operation={text.challengeVersions.sinceSeen}
        />
        <Button variant="outline" className="border-input" onClick={retry}>
          {text.retry}
        </Button>
      </div>
    )
  }
  const { before, after } = loaded.value
  // Something can have changed and changed back.
  if (changedFieldsOf(revisionChanges(before, after)).length === 0) return null
  return (
    <UpdateSummary
      revisions={loaded.value}
      count={
        versions.filter(
          ({ version }) => version > before.version && version <= after.version
        ).length
      }
      onSeen={() => onSeen(after.version)}
    />
  )
}

const pageHeading = () => document.querySelector<HTMLElement>("main h1")

type UpdateSummaryProps = {
  revisions: Revisions
  /** How many updates lie between the revisions. */
  count: number
  onSeen: () => void
}

function UpdateSummary({ revisions, count, onSeen }: UpdateSummaryProps) {
  const text = useText().challengeVersions
  const headingId = useId()
  const section = useRef<HTMLElement>(null)
  useFocusAfterUnmount(section, pageHeading)
  const { after } = revisions
  return (
    <section
      ref={section}
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-md bg-card p-3"
    >
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={headingId} className="font-semibold">
            {text.sinceSeen}
          </h2>
          <Byline actor={after.actor} at={after.at}>
            {count > 1 && <span>{text.updates(count)}</span>}
          </Byline>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="border-input"
          onClick={onSeen}
        >
          {text.gotIt}
        </Button>
      </header>
      <RevisionComparison {...revisions} />
    </section>
  )
}
