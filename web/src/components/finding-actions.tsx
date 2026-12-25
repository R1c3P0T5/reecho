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
    <ChallengeFieldset className="-mx-2 -my-1 ml-auto flex gap-x-1 max-lg:flex-wrap lg:shrink-0 text-muted-foreground max-md:gap-x-0 max-md:[&_button]:px-1.5">
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={openCommentForms.includes(finding.number)}
        onClick={() => toggleCommentForm(finding)}
      >
        {text.comment}
      </Button>
      {finding.status === "open" && (
        <Button
          variant="ghost"
          size="sm"
          data-action="edit"
          onClick={() => edit(finding)}
        >
          {text.edit}
        </Button>
      )}
      {finding.status !== "closed" && <WorkOnFinding finding={finding} />}
      {judgementsOf[finding.status].map((judgement) => (
        <Button
          key={judgement}
          variant="ghost"
          size="sm"
          data-action={judgement}
          onClick={() => judge(finding, judgement)}
        >
          {text.judgements[judgement].action}
        </Button>
      ))}
    </ChallengeFieldset>
  )
}
