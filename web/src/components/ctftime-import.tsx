import { useState } from "react"

import type { CTFtimeEvent } from "@/api"
import {
  type CTFtimeChoice,
  CTFtimeChoices,
} from "@/components/ctftime-choices"
import { CTFtimeEventField } from "@/components/ctftime-event-field"
import { TitledDialog } from "@/components/titled-dialog"
import type { CompetitionField } from "@/edits"
import { DialogLock } from "@/hooks/use-dialog-lock"
import { useText } from "@/i18n/language"

type Props = {
  defaultEvent: string
  /** Compares the event with what the form holds now. */
  choicesOf: (event: CTFtimeEvent) => CTFtimeChoice[]
  onChoose: (event: CTFtimeEvent, fields: CompetitionField[]) => void
}

/** Takes over chosen values of a CTFtime event into a form. */
export function CTFtimeImport({ defaultEvent, choicesOf, onChoose }: Props) {
  const text = useText()
  const [offer, setOffer] = useState<{
    event: CTFtimeEvent
    choices: CTFtimeChoice[]
  }>()
  const [open, setOpen] = useState(false)

  function show(event: CTFtimeEvent) {
    setOffer({ event, choices: choicesOf(event) })
    setOpen(true)
  }

  return (
    <>
      {/* A read saves nothing, so the form around it stays free to close and to leave. */}
      <DialogLock value={null}>
        <CTFtimeEventField defaultValue={defaultEvent} onRead={show} />
      </DialogLock>
      <TitledDialog
        title={text.ctftime.choicesTitle}
        open={open}
        onOpenChange={setOpen}
      >
        {offer && (
          <CTFtimeChoices
            choices={offer.choices}
            onChoose={(fields) => {
              onChoose(offer.event, fields)
              setOpen(false)
            }}
          />
        )}
      </TitledDialog>
    </>
  )
}
