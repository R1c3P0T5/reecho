import type { Finding } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { Button } from "@/components/ui/button"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useText } from "@/i18n/language"

export function FindingActions({ finding }: { finding: Finding }) {
  const text = useText()
  const { edit } = useFindingControl()
  if (finding.status !== "open") return null
  return (
    <ChallengeFieldset className="-mx-2 -my-1 ml-auto flex shrink-0 gap-x-1 max-lg:flex-wrap">
      <Button variant="ghost" size="sm" onClick={() => edit(finding)}>
        {text.edit}
      </Button>
    </ChallengeFieldset>
  )
}
