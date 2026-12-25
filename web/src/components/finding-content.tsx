import { useEffect, useRef } from "react"

import { actorName } from "@/actors"
import type { Finding } from "@/api"
import { Byline } from "@/components/byline"
import { CommentForm } from "@/components/comment-form"
import { Comments } from "@/components/comments"
import { EditFinding } from "@/components/edit-finding"
import { FindingActions } from "@/components/finding-actions"
import { FindingRelations } from "@/components/finding-relations"
import { JudgeFinding } from "@/components/judge-finding"
import { Markdown } from "@/components/markdown"
import { OutdatedFindingMark } from "@/components/outdated-finding-mark"
import { TimeSince } from "@/components/time-since"
import { VerdictItem } from "@/components/verdict-item"
import { effectiveVerdict } from "@/findings"
import { useCommenting } from "@/hooks/use-commenting"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = { finding: Finding; findings: Finding[] }

/** Everything about a finding below its title. */
export function FindingContent({ finding, findings }: Props) {
  const text = useText()
  const {
    challenge,
    comment,
    openCommentForms,
    closeCommentForm,
    takeCommentFocus,
    edited,
    questions,
  } = useFindingControl()
  const { sent, send } = useCommenting(
    (text) => comment(finding, text),
    () => closeCommentForm(finding)
  )
  const { body, actor, at, last_edit, verdicts, comments } = finding
  const standing = effectiveVerdict(verdicts)
  const inEdit = edited.get(finding.number)
  const question = questions.get(finding.number)
  // A finding has one form at a time.
  const offeredActions = !inEdit && !question && (
    <FindingActions finding={finding} />
  )
  const commentForm = useRef<HTMLDivElement>(null)
  const isCommenting = openCommentForms.includes(finding.number)
  useEffect(() => {
    if (isCommenting && takeCommentFocus(finding.number))
      commentForm.current?.querySelector("textarea")?.focus()
  }, [isCommenting, takeCommentFocus, finding.number])
  return (
    <div className="flex flex-col gap-2 md:pl-9">
      {inEdit ? (
        <EditFinding finding={inEdit} findings={findings} />
      ) : (
        body && <Markdown headingsBelow={3}>{body}</Markdown>
      )}
      <div className="flex items-end justify-between gap-x-4 gap-y-1 max-lg:flex-wrap">
        <Byline actor={actor} at={at}>
          <FindingRelations finding={finding} findings={findings} />
          {last_edit && (
            <TimeSince
              time={last_edit.at}
              phrase={(age) =>
                text.editedBy(visibleText(actorName(last_edit.actor)), age)
              }
            />
          )}
          {finding.before_update && <OutdatedFindingMark finding={finding} />}
        </Byline>
        {verdicts.length === 0 && offeredActions}
      </div>
      {verdicts.length > 0 && (
        <div className="flex items-end justify-between gap-x-4 gap-y-1 border-t pt-2 max-lg:flex-wrap">
          <ol className="flex min-w-60 flex-1 flex-col gap-2">
            {verdicts.map((verdict, index) => (
              <VerdictItem
                key={verdict.version}
                verdict={verdict}
                previous={effectiveVerdict(verdicts.slice(0, index))}
                isPast={verdict !== standing}
              />
            ))}
          </ol>
          {offeredActions}
        </div>
      )}
      {question && (
        <JudgeFinding
          // The note starts anew for another judgement.
          key={question.judgement}
          question={question}
          findings={findings}
        />
      )}
      {comments.length > 0 && (
        <div className="border-t pt-2">
          <Comments
            comments={comments}
            headingsBelow={3}
            commentToFocus={sent}
          />
        </div>
      )}
      {isCommenting && (
        <div ref={commentForm}>
          <CommentForm
            challenge={challenge}
            finding={finding.number}
            headingsBelow={3}
            onSubmit={send}
          />
        </div>
      )}
    </div>
  )
}
