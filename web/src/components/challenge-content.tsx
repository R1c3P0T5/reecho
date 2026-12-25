import { useId, useMemo } from "react"

import type { FullChallenge } from "@/api"
import { changesChallenge } from "@/board-events"
import { categoriesOf } from "@/categories"
import { ChallengeActions } from "@/components/challenge-actions"
import { ChallengeDeleted } from "@/components/challenge-deleted"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { ChallengeHeader } from "@/components/challenge-header"
import { ChallengeHints } from "@/components/challenge-hints"
import { ChallengeProgress } from "@/components/challenge-progress"
import { ChallengeTabs } from "@/components/challenge-tabs"
import { ChallengeVersions } from "@/components/challenge-versions"
import { ClaimControls } from "@/components/claim-controls"
import { EditChallenge } from "@/components/edit-challenge"
import { FlagControls } from "@/components/flag-controls"
import { MaterialProperties } from "@/components/material-properties"
import { OrganizerText } from "@/components/organizer-text"
import { PageContent } from "@/components/page-content"
import { PropertyFold } from "@/components/property-fold"
import { RefreshFailure } from "@/components/refresh-failure"
import { UnseenUpdate } from "@/components/unseen-update"
import { UploadLeaveQuestion } from "@/components/upload-leave-question"
import { WorkProperties } from "@/components/work-properties"
import type { ChallengeControl } from "@/hooks/use-challenge"
import {
  useVersionList,
  VersionListContext,
} from "@/hooks/use-challenge-versions"
import { useCompetition } from "@/hooks/use-competition"
import { FindingNumbers } from "@/hooks/use-finding-numbers"
import { useIsWide } from "@/hooks/use-is-wide"
import { useLateReport } from "@/hooks/use-late-failure"
import { useRefuseStrayDrops } from "@/hooks/use-refuse-stray-drops"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  control: ChallengeControl
}

export function ChallengeContent({ challenge, control }: Props) {
  const text = useText()
  const { competition } = useCompetition()
  const descriptionId = useId()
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
  const isWide = useIsWide()
  const work = <WorkProperties challenge={challenge} control={control} />
  const material = (
    <MaterialProperties challenge={challenge} onUploaded={control.refresh} />
  )
  const listed = challenge.findings.map(({ number }) => number).join()
  // Every text with a link renders again when the set changes.
  const numbers = useMemo(
    () => new Set(listed.split(",").map(Number)),
    [listed]
  )
  return (
    <FindingNumbers value={numbers}>
      <VersionListContext value={versions}>
        <PageContent>
          {isDeleted && <ChallengeDeleted />}
          <UploadLeaveQuestion challengeId={challenge.id} />
          {refreshFailure && (
            <RefreshFailure
              failure={refreshFailure}
              onRetry={control.refreshAll}
            />
          )}
          <ClaimControls
            challenges={[challenge]}
            findings={challenge.findings}
            onClaim={control.claim}
            onRenew={control.renew}
            onRelease={control.release}
            onReport={(...work) => reportLate(control.report(...work))}
          >
            <FlagControls
              challenge={challenge}
              flagFormat={competition.flag_format}
              onSave={control.saveFlag}
              onJudge={control.judgeFlag}
            >
              {/* The space lets the end of the page scroll above a notice. */}
              <div className="page-split pb-16">
                <div className="flex min-w-0 flex-col gap-8">
                  <div className="flex min-w-0 flex-col gap-4">
                    <ChallengeFieldset>
                      <ChallengeHeader
                        challenge={challenge}
                        actions={<ChallengeActions challenge={challenge} />}
                        editButton={
                          <EditChallenge
                            challenge={challenge}
                            categories={categoriesOf(control.otherChallenges)}
                            onSave={control.edit}
                          />
                        }
                        versionsButton={
                          <ChallengeVersions challenge={challenge} />
                        }
                      />
                    </ChallengeFieldset>
                    <UnseenUpdate challenge={challenge} />
                    <section aria-labelledby={descriptionId}>
                      <h2 id={descriptionId} className="sr-only">
                        {text.description}
                      </h2>
                      {challenge.description ? (
                        <OrganizerText
                          challenge={challenge}
                          name={text.description}
                          headingsBelow={2}
                        >
                          {challenge.description}
                        </OrganizerText>
                      ) : (
                        <p className="text-muted-foreground">
                          {text.noDescription}
                        </p>
                      )}
                    </section>
                    {challenge.hints.length > 0 && (
                      <ChallengeHints challenge={challenge} />
                    )}
                  </div>
                  {!isWide && (
                    <>
                      {work}
                      <PropertyFold>{material}</PropertyFold>
                    </>
                  )}
                  <ChallengeProgress
                    competition={competition}
                    challenge={challenge}
                  />
                  <ChallengeTabs challenge={challenge} control={control} />
                </div>
                {isWide && (
                  <aside className="flex min-w-0 flex-col gap-8">
                    {work}
                    {material}
                  </aside>
                )}
              </div>
            </FlagControls>
          </ClaimControls>
        </PageContent>
      </VersionListContext>
    </FindingNumbers>
  )
}
