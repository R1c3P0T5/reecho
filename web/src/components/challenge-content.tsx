import { useId, useMemo } from "react"

import type { FullChallenge } from "@/api"
import { changesChallenge } from "@/board-events"
import { categoriesOf } from "@/categories"
import { acceptsWork } from "@/claims"
import { Activity } from "@/components/activity"
import { AttachmentSection } from "@/components/attachment-section"
import { ChallengeActions } from "@/components/challenge-actions"
import { ChallengeDeleted } from "@/components/challenge-deleted"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { ChallengeHeader } from "@/components/challenge-header"
import { ChallengeHints } from "@/components/challenge-hints"
import { ChallengeProgress } from "@/components/challenge-progress"
import { ChallengeVersions } from "@/components/challenge-versions"
import { ClaimControls } from "@/components/claim-controls"
import { Connection } from "@/components/connection"
import { CurrentWork } from "@/components/current-work"
import { Discussion } from "@/components/discussion"
import { EditChallenge } from "@/components/edit-challenge"
import { FindingControls } from "@/components/finding-controls"
import { Findings } from "@/components/findings"
import { FlagControls } from "@/components/flag-controls"
import { Flags } from "@/components/flags"
import { OrganizerText } from "@/components/organizer-text"
import { PageContent } from "@/components/page-content"
import { RefreshFailure } from "@/components/refresh-failure"
import { UnseenUpdate } from "@/components/unseen-update"
import { UploadLeaveQuestion } from "@/components/upload-leave-question"
import { WriteupSection } from "@/components/writeup-section"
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
  /** What the organizers hand out to solve the challenge. */
  const handouts = (
    <div className="flex min-w-0 flex-col gap-6">
      {challenge.connection && <Connection connection={challenge.connection} />}
      <AttachmentSection
        challenge={challenge}
        source="challenge"
        onUploaded={control.refresh}
      />
    </div>
  )
  const currentWork = acceptsWork(challenge) && (
    <ChallengeFieldset>
      <CurrentWork challenge={challenge} />
    </ChallengeFieldset>
  )
  const flags = <Flags challenge={challenge} />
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
              <div className="page-split border-b pb-8">
                <div className="flex min-w-0 flex-col gap-6">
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
                      onMove={control.move}
                      onAssign={control.assign}
                      onUnassign={control.unassign}
                    />
                  </ChallengeFieldset>
                  <UnseenUpdate challenge={challenge} />
                  {!isWide && handouts}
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
                {isWide && handouts}
              </div>
              {/* The space lets the end of the page scroll above a notice. */}
              <div className="page-split pb-16">
                <div className="flex min-w-0 flex-col gap-8">
                  {!isWide && currentWork}
                  {!isWide && flags}
                  <ChallengeProgress
                    competition={competition}
                    challenge={challenge}
                  />
                  <FindingControls
                    challenge={challenge}
                    onComment={control.comment}
                    onEdit={control.editFinding}
                    onJudge={control.judgeFinding}
                    onUndo={(...verdict) =>
                      reportLate(control.undoVerdict(...verdict))
                    }
                  >
                    <Findings
                      findings={challenge.findings}
                      onAdd={control.addFinding}
                    />
                  </FindingControls>
                </div>
                <aside className="flex min-w-0 flex-col gap-8">
                  {isWide && currentWork}
                  {isWide && flags}
                  <Discussion
                    challenge={challenge}
                    onComment={control.comment}
                  />
                  <AttachmentSection
                    challenge={challenge}
                    source="team"
                    onUploaded={control.refresh}
                  />
                  <WriteupSection challenge={challenge} />
                  <Activity challenge={challenge} />
                </aside>
              </div>
            </FlagControls>
          </ClaimControls>
        </PageContent>
      </VersionListContext>
    </FindingNumbers>
  )
}
