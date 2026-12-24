import type { Finding } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { Button } from "@/components/ui/button"
import { WorkOnFinding } from "@/components/work-on-finding"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useText } from "@/i18n/language"
import { judgementsOf } from "@/judgements"

export function FindingActions({ finding }: { finding: Finding }) {
  const text = useText()
  const { edit, judge, openCommentForms, toggleCommentForm } =
    useFindingControl()
  return (
    <ChallengeFieldset className="-mx-2 -my-1 ml-auto flex shrink-0 gap-x-1 max-lg:flex-wrap text-muted-foreground">
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={openCommentForms.includes(finding.number)}
        onClick={() => toggleCommentForm(finding)}
      >
        {text.comment}
      </Button>
      {finding.status === "open" && (
        <Button variant="ghost" size="sm" onClick={() => edit(finding)}>
          {text.edit}
        </Button>
      )}
      {finding.status !== "closed" && <WorkOnFinding finding={finding} />}
      {judgementsOf[finding.status].map((judgement) => (
        <Button
          key={judgement}
          variant="ghost"
          size="sm"
          onClick={() => judge(finding, judgement)}
        >
          {text.judgements[judgement].action}
        </Button>
      ))}
    </ChallengeFieldset>
  )
}
