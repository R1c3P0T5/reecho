import { Link, useLocation } from "react-router"

import type { FullChallenge } from "@/api"
import { Activity } from "@/components/activity"
import { Discussion } from "@/components/discussion"
import { FindingControls } from "@/components/finding-controls"
import { FindingViews } from "@/components/finding-views"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WriteupSummary } from "@/components/writeup-summary"
import { notClosed, withStatus } from "@/findings"
import type { ChallengeControl } from "@/hooks/use-challenge"
import { type ChallengeTab, useChallengeTab } from "@/hooks/use-challenge-tab"
import { useLateReport } from "@/hooks/use-late-failure"
import { useNewComments } from "@/hooks/use-new-comments"
import { useText } from "@/i18n/language"

type Props = { challenge: FullChallenge; control: ChallengeControl }

/** What the team says and finds about a challenge. Hidden tabs keep what is typed in them. */
export function ChallengeTabs({ challenge, control }: Props) {
  const text = useText()
  const { state } = useLocation()
  const reportLate = useLateReport(challenge)
  const { tabs, current, searchFor } = useChallengeTab(challenge)
  const { findings, comments } = challenge
  const fresh = useNewComments(challenge.id, comments, current === "discussion")
  const toReview = withStatus(findings, "open").length

  const labels: Record<ChallengeTab, string> = {
    discussion: text.discussion,
    findings: text.findings,
    writeup: text.writeup.title,
    activity: text.activity,
  }
  const counts: Partial<Record<ChallengeTab, number>> = {
    discussion: comments.length,
    findings: notClosed(findings).length,
  }
  const notes: Partial<Record<ChallengeTab, string | false>> = {
    discussion: fresh > 0 && text.newComments(fresh),
    findings: toReview > 0 && text.toReview(toReview),
  }

  return (
    <Tabs value={current} className="min-w-0 gap-4">
      <TabsList
        variant="line"
        className="w-full justify-start overflow-x-auto rounded-none border-b p-0 group-data-horizontal/tabs:h-auto"
      >
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab}
            value={tab}
            nativeButton={false}
            render={<Link to={{ search: searchFor(tab) }} state={state} />}
            className="h-9 flex-none rounded-sm px-2 group-data-horizontal/tabs:after:bottom-0 focus-visible:ring-inset"
          >
            {labels[tab]}
            {!!counts[tab] && (
              <span className="text-muted-foreground tabular-nums">
                {counts[tab]}
              </span>
            )}
            {notes[tab] && (
              <span className="rounded-sm bg-secondary px-1.5 text-foreground text-xs leading-5 whitespace-nowrap">
                {notes[tab]}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="discussion" keepMounted>
        <Discussion challenge={challenge} onComment={control.comment} />
      </TabsContent>
      <TabsContent value="findings" keepMounted>
        <FindingControls
          challenge={challenge}
          onComment={control.comment}
          onEdit={control.editFinding}
          onJudge={control.judgeFinding}
          onUndo={(...verdict) => reportLate(control.undoVerdict(...verdict))}
        >
          <FindingViews challenge={challenge} onAdd={control.addFinding} />
        </FindingControls>
      </TabsContent>
      {tabs.includes("writeup") && (
        <TabsContent value="writeup" keepMounted>
          <WriteupSummary challenge={challenge} />
        </TabsContent>
      )}
      <TabsContent value="activity" keepMounted>
        <Activity challenge={challenge} />
      </TabsContent>
    </Tabs>
  )
}
