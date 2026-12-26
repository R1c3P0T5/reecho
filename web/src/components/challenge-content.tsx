import { useMemo } from "react"

import type { FullChallenge } from "@/api"
import { changesChallenge } from "@/board-events"
import { ChallengeDeleted } from "@/components/challenge-deleted"
import { ChallengeInformation } from "@/components/challenge-information"
import { ChallengeProgress } from "@/components/challenge-progress"
import { ChallengeTabs } from "@/components/challenge-tabs"
import { ClaimControls } from "@/components/claim-controls"
import { FlagControls } from "@/components/flag-controls"
import { Flags } from "@/components/flags"
import { PageContent } from "@/components/page-content"
import { RefreshFailure } from "@/components/refresh-failure"
import { TeamFiles } from "@/components/team-files"
import { TeamFilesFold } from "@/components/team-files-fold"
import { WorkProperties } from "@/components/work-properties"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { ChallengeInView } from "@/hooks/use-challenge-in-view"
import {
  useVersionList,
  VersionListContext,
} from "@/hooks/use-challenge-versions"
import { useCompetition } from "@/hooks/use-competition"
import { FindingNumbers } from "@/hooks/use-finding-numbers"
import { useLateReport } from "@/hooks/use-late-failure"
import { useReadWhileShown } from "@/hooks/use-read-while-shown"
import { useRefuseStrayDrops } from "@/hooks/use-refuse-stray-drops"
import { useStateSeen } from "@/hooks/use-seen-states"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useUploadLeaveCheck } from "@/hooks/use-upload-leave-check"

type Props = {
  challenge: FullChallenge
  control: ChallengeControl
}

export function ChallengeContent({ challenge, control }: Props) {
  const { competition } = useCompetition()
  const { isDeleted, refreshFailure } = control
  useMatchingTeamEvents(
    competition.team,
    (event) => changesChallenge(event, challenge),
    control.refresh,
    control.hasSeen
  )
  const versions = useVersionList(challenge.id, challenge.version)
  const reportLate = useLateReport(challenge)
  useRefuseStrayDrops()
  useStateSeen(challenge)
  useReadWhileShown(competition.team, challenge.id)
  useUploadLeaveCheck(challenge.id)
  const listed = challenge.findings.map(({ number }) => number).join()
  // Every text with a link renders again when the set changes.
  const numbers = useMemo(
    () => new Set(listed.split(",").map(Number)),
    [listed]
  )
  return (
    <ChallengeInView value={challenge}>
      <FindingNumbers value={numbers}>
        <VersionListContext value={versions}>
          <PageContent>
            {isDeleted && <ChallengeDeleted />}
            {refreshFailure && (
              <RefreshFailure
                failure={refreshFailure}
                onRetry={control.refreshAll}
              />
            )}
            <ClaimControls
              onClaim={control.claim}
              onRenew={control.renew}
              onRelease={control.release}
              onReport={(...work) => reportLate(control.report(...work))}
            >
              <FlagControls
                challenge={challenge}
                onSave={control.saveFlag}
                onJudge={control.judgeFlag}
              >
                {/* The space lets the end of the page scroll above a notice. */}
                <div className="page-split pb-16 xl:grid-rows-[auto_1fr]">
                  <div className="min-w-0 xl:col-start-1 xl:row-start-1">
                    <ChallengeInformation
                      challenge={challenge}
                      control={control}
                    />
                  </div>
                  {/* One place in the tree at every width, so that a resize keeps what is typed. */}
                  <aside className="flex min-w-0 flex-col gap-8 xl:col-start-2 xl:row-span-2 xl:row-start-1">
                    <WorkProperties challenge={challenge} control={control} />
                    <Flags challenge={challenge} />
                    <TeamFilesFold challenge={challenge}>
                      <TeamFiles
                        challenge={challenge}
                        onChanged={control.refresh}
                      />
                    </TeamFilesFold>
                  </aside>
                  <div className="flex min-w-0 flex-col gap-8 xl:col-start-1 xl:row-start-2">
                    <ChallengeProgress
                      competition={competition}
                      challenge={challenge}
                    />
                    <ChallengeTabs challenge={challenge} control={control} />
                  </div>
                </div>
              </FlagControls>
            </ClaimControls>
          </PageContent>
        </VersionListContext>
      </FindingNumbers>
    </ChallengeInView>
  )
}
