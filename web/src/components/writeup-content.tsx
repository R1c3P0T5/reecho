import { useMemo } from "react"

import type { BoardCompetition, FullChallenge } from "@/api"
import { changesChallenge } from "@/board-events"
import { BackLink } from "@/components/back-link"
import { ChallengeDeleted } from "@/components/challenge-deleted"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import { WriteupReading } from "@/components/writeup-reading"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { FindingNumbers, FindingsPath } from "@/hooks/use-finding-numbers"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useWriteup } from "@/hooks/use-writeup"
import { useText } from "@/i18n/language"

type Props = {
  competition: BoardCompetition
  challenge: FullChallenge
  control: ChallengeControl
}

export function WriteupContent({ competition, challenge, control }: Props) {
  const text = useText().writeup
  const { team } = competition
  useMatchingTeamEvents(
    team,
    (event) => changesChallenge(event, challenge),
    control.refresh,
    control.hasSeen
  )
  const writeup = useWriteup(challenge.id, team)
  const challengePath = `/challenges/${challenge.id}`
  const listed = challenge.findings.map(({ number }) => number).join()
  // Every text with a link renders again when the set changes.
  const numbers = useMemo(
    () => new Set(listed.split(",").map(Number)),
    [listed]
  )
  const refreshFailure = control.refreshFailure ?? writeup.refreshFailure
  return (
    <FindingNumbers value={numbers}>
      <FindingsPath value={challengePath}>
        <PageContent>
          {control.isDeleted && <ChallengeDeleted />}
          {refreshFailure && (
            <RefreshFailure
              failure={refreshFailure}
              onRetry={() => {
                control.refreshAll()
                writeup.refresh()
              }}
            />
          )}
          {/* The space lets the end of the page scroll above a notice. */}
          <div className="page-main pb-16">
            <header className="flex min-w-0 flex-col gap-2">
              <BackLink to={challengePath}>
                <span className="wrap-anywhere min-w-0">
                  <UntrustedText>{challenge.name}</UntrustedText>
                </span>
              </BackLink>
              <PageHeading>{text.heading(challenge.name)}</PageHeading>
            </header>
            <WhenLoaded loaded={writeup.loaded} onRetry={writeup.retry}>
              {(current) => <WriteupReading writeup={current} />}
            </WhenLoaded>
          </div>
        </PageContent>
      </FindingsPath>
    </FindingNumbers>
  )
}
