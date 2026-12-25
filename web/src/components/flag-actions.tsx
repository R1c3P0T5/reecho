import type { Flag } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { Button } from "@/components/ui/button"
import { nextStatuses } from "@/flags"
import { useFlagControl } from "@/hooks/use-flag-control"
import { useText } from "@/i18n/language"

type Props = { flag: Flag; flagText: string }

export function FlagActions({ flag, flagText }: Props) {
  const text = useText()
  const { judge } = useFlagControl()
  return (
    <ChallengeFieldset className="-mr-2.5 ml-auto flex text-muted-foreground">
      {nextStatuses[flag.status].map((status) => (
        <Button
          key={status}
          variant="ghost"
          size="sm"
          onClick={() => judge(flag, flagText, status)}
        >
          {text.flagJudgments[status].action}
        </Button>
      ))}
    </ChallengeFieldset>
  )
}
