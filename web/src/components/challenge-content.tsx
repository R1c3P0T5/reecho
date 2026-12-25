import { useId, useMemo } from "react"

import type { BoardCompetition, FullChallenge } from "@/api"
import { changesChallenge, changesOwnWork } from "@/board-events"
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
import { ClaimControls } from "@/components/claim-controls"
import { Connection } from "@/components/connection"
import { CTFdFiles } from "@/components/ctfd-files"
import { CurrentWork } from "@/components/current-work"
import { Discussion } from "@/components/discussion"
import { EditChallenge } from "@/components/edit-challenge"
import { FindingControls } from "@/components/finding-controls"
import { Findings } from "@/components/findings"
import { FlagControls } from "@/components/flag-controls"
import { Flags } from "@/components/flags"
import { Markdown } from "@/components/markdown"
import { PageContent } from "@/components/page-content"
import { RefreshFailure } from "@/components/refresh-failure"
import { UploadLeaveQuestion } from "@/components/upload-leave-question"
import { WriteupSection } from "@/components/writeup-section"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { FindingNumbers } from "@/hooks/use-finding-numbers"
import { useIsWide } from "@/hooks/use-is-wide"
import { useLateReport } from "@/hooks/use-late-failure"
import { useRefuseStrayDrops } from "@/hooks/use-refuse-stray-drops"
import { useMatchingTeamEvents } from "@/hooks/use-team-events"
import { useViewer } from "@/hooks/use-viewer"
import { useText } from "@/i18n/language"

type Props = {
  competition: BoardCompetition
  challenge: FullChallenge
  control: ChallengeControl
}

export function ChallengeContent({ competition, challenge, control }: Props) {
  const text = useText()
  const descriptionId = useId()
  const { isDeleted, refreshFailure } = control
  const { team } = competition
  const viewer = useViewer()
  useMatchingTeamEvents(
    team,
    (event) => changesChallenge(event, challenge),
    control.refresh,
    control.hasSeen
  )
  useMatchingTeamEvents(
    team,
    (event) => changesOwnWork(event, competition.id, viewer.id),
    control.refreshBoard,
    control.hasSeenOnBoard
  )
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
      >
        {challenge.files.length > 0 && <CTFdFiles files={challenge.files} />}
      </AttachmentSection>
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
                    onMove={control.move}
                    onAssign={control.assign}
                    onUnassign={control.unassign}
                  />
                </ChallengeFieldset>
                {!isWide && handouts}
                <section aria-labelledby={descriptionId}>
                  <h2 id={descriptionId} className="sr-only">
                    {text.description}
                  </h2>
                  {challenge.description ? (
                    <Markdown headingsBelow={2}>
                      {challenge.description}
                    </Markdown>
                  ) : (
                    <p className="text-muted-foreground">
                      {text.noDescription}
                    </p>
                  )}
                </section>
                {challenge.hints.length > 0 && (
                  <ChallengeHints hints={challenge.hints} />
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
                <Discussion challenge={challenge} onComment={control.comment} />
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
    </FindingNumbers>
  )
}
