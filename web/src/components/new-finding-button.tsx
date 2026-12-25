import { PlusIcon } from "lucide-react"

import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"

type Props = { id?: string; onClick: () => void }

export function NewFindingButton({ id, onClick }: Props) {
  const text = useText()
  return (
    <ChallengeFieldset className="ml-auto">
      <Button
        id={id}
        variant="outline"
        className="border-input"
        onClick={onClick}
      >
        <PlusIcon data-icon="inline-start" />
        {text.newFinding}
      </Button>
    </ChallengeFieldset>
  )
}
