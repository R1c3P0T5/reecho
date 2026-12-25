import { ChevronDownIcon } from "lucide-react"
import { type Ref, useId, useState } from "react"

import type { ChallengeVersion } from "@/api"
import { Byline } from "@/components/byline"
import { RevisionComparison } from "@/components/revision-comparison"
import { Button } from "@/components/ui/button"
import { WhenLoaded } from "@/components/when-loaded"
import { useFieldNames } from "@/hooks/use-field-names"
import { useRevisions } from "@/hooks/use-revisions"

type Props = {
  ref?: Ref<HTMLButtonElement>
  challengeId: string
  version: ChallengeVersion
  isOpenAtFirst: boolean
}

/** An update of a challenge, compared with the version before on request. */
export function VersionItem({
  ref,
  challengeId,
  version,
  isOpenAtFirst,
}: Props) {
  const { label } = useFieldNames()
  const comparisonId = useId()
  const [isOpen, setIsOpen] = useState(isOpenAtFirst)
  return (
    <li className="flex flex-col gap-1 py-2">
      <Button
        ref={ref}
        variant="ghost"
        aria-expanded={isOpen}
        aria-controls={isOpen ? comparisonId : undefined}
        className="-ml-2.5 h-auto min-h-8 max-w-full shrink self-start whitespace-normal py-1 text-left aria-expanded:bg-transparent"
        onClick={() => setIsOpen(!isOpen)}
      >
        <bdi className="wrap-anywhere min-w-0">{label(version.changed)}</bdi>
        <ChevronDownIcon
          data-icon="inline-end"
          className="in-aria-expanded:rotate-180"
        />
      </Button>
      <Byline actor={version.actor} at={version.at} />
      {isOpen && (
        <div id={comparisonId} className="min-w-0 pt-2">
          <PreviousComparison
            challengeId={challengeId}
            version={version.version}
          />
        </div>
      )}
    </li>
  )
}

type PreviousComparisonProps = { challengeId: string; version: number }

function PreviousComparison({ challengeId, version }: PreviousComparisonProps) {
  const { loaded, retry } = useRevisions(challengeId, version - 1, version)
  return (
    <WhenLoaded loaded={loaded} onRetry={retry}>
      {(revisions) => <RevisionComparison {...revisions} />}
    </WhenLoaded>
  )
}
