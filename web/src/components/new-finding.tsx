import { useId, useRef } from "react"
import { useLocation, useNavigate } from "react-router"

import type { Finding, FindingDetails } from "@/api"
import { FindingForm } from "@/components/finding-form"
import { InPlaceForm } from "@/components/in-place-form"
import { NewFindingButton } from "@/components/new-finding-button"
import { findingTitleId, listed } from "@/findings"
import { useDraft } from "@/hooks/use-draft"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useItemToFocus } from "@/hooks/use-item-to-focus"
import { enteredFields, useLateReport } from "@/hooks/use-late-failure"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"

type Props = {
  findings: Finding[]
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onAdd: (details: FindingDetails) => Promise<Finding>
}

export function NewFinding({ findings, isOpen, onOpenChange, onAdd }: Props) {
  const text = useText()
  const { search, state } = useLocation()
  const navigate = useNavigate()
  const buttonId = useId()
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()

  async function add(details: FindingDetails) {
    const { number } = await onAdd(details)
    setItemToFocus(findingTitleId(number))
    onOpenChange(false)
    navigate({ search, hash: `#${number}` }, { state, replace: true })
  }

  if (isOpen) {
    return (
      <InPlaceForm
        label={text.newFinding}
        onClose={() => onOpenChange(false)}
        elementToFocus={() =>
          takeItemToFocus() ?? document.getElementById(buttonId)
        }
        className="basis-full"
      >
        <DraftedFinding earlier={findings} onSubmit={add} />
      </InPlaceForm>
    )
  }
  return <NewFindingButton id={buttonId} onClick={() => onOpenChange(true)} />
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
