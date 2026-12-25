import { PlusIcon } from "lucide-react"
import { useId, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router"

import type { Finding, FindingDetails } from "@/api"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { FindingForm } from "@/components/finding-form"
import { InPlaceForm } from "@/components/in-place-form"
import { Button } from "@/components/ui/button"
import { findingTitleId, listed } from "@/findings"
import { useDraft } from "@/hooks/use-draft"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useItemToFocus } from "@/hooks/use-item-to-focus"
import { enteredFields, useLateReport } from "@/hooks/use-late-failure"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  findings: Finding[]
  onAdd: (details: FindingDetails) => Promise<Finding>
}

export function NewFinding({ findings, onAdd }: Props) {
  const text = useText()
  const { search, state } = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const buttonId = useId()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function add(details: FindingDetails) {
    const { number } = await onAdd(details)
    setItemToFocus(findingTitleId(number))
    setOpen(false)
    navigate({ search, hash: `#${number}` }, { state, replace: true })
  }

  if (open) {
    return (
      <InPlaceForm
        label={text.newFinding}
        onClose={() => setOpen(false)}
        elementToFocus={() =>
          takeItemToFocus() ?? document.getElementById(buttonId)
        }
        className="basis-full"
      >
        <DraftedFinding earlier={findings} onSubmit={add} />
      </InPlaceForm>
    )
  }
  return (
    <ChallengeFieldset className="ml-auto">
      <Button
        id={buttonId}
        variant="outline"
        className="border-input"
        onClick={() => setOpen(true)}
      >
        <PlusIcon data-icon="inline-start" />
        {text.newFinding}
      </Button>
    </ChallengeFieldset>
  )
}

type DraftedFindingProps = {
  earlier: Finding[]
  onSubmit: (details: FindingDetails) => Promise<void>
}

/** Goes on with the draft each time the form opens. */
function DraftedFinding({ earlier, onSubmit }: DraftedFindingProps) {
  const text = useText()
  const { challenge } = useFindingControl()
  const reportLate = useLateReport(challenge, (text) =>
    text.inputKept(text.quoted(text.newFinding))
  )
  const draft = useDraft<FindingDetails>(`${challenge.id} new finding`)
  const entered = useRef<Partial<FindingDetails>>(draft.initial)
  useUnsavedInput(() => {
    const { title, body, based_on } = entered.current
    return Boolean(title?.trim() || body?.trim() || based_on?.length)
  }, draft.forget)
  return (
    <FindingForm
      details={draft.initial}
      earlier={earlier}
      submitLabel={text.add}
      pendingLabel={text.adding}
      onChange={(changes) => {
        entered.current = { ...entered.current, ...changes }
        draft.keep(changes)
      }}
      onSubmit={async (details) => {
        await reportLate(onSubmit(details), (text) =>
          enteredFields([
            [text.findingTitle, details.title],
            [text.findingBody, details.body],
            [text.basedOnLabel, listed(details.based_on, text)],
          ])
        )
        draft.forget()
      }}
    />
  )
}
