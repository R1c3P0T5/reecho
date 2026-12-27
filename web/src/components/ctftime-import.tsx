import { type ComponentProps, useState } from "react"

import type { CTFtimeEvent } from "@/api"
import {
  type CTFtimeChoice,
  CTFtimeChoices,
} from "@/components/ctftime-choices"
import { CTFtimeEventField } from "@/components/ctftime-event-field"
import { hasLogo, type LogoField } from "@/components/logo-field"
import { TitledDialog } from "@/components/titled-dialog"
import type { CompetitionField } from "@/edits"
import { DialogLock } from "@/hooks/use-dialog-lock"
import { useOfferedLogo } from "@/hooks/use-offered-logo"
import { useText } from "@/i18n/language"

type Props = {
  defaultEvent: string
  /** Compares the event with what the form holds now. */
  choicesOf: (event: CTFtimeEvent) => CTFtimeChoice[]
  onChoose: (event: CTFtimeEvent, fields: CompetitionField[]) => void
  logo: ComponentProps<typeof LogoField>
}

/** Takes over chosen values of a CTFtime event into a form. */
export function CTFtimeImport({
  defaultEvent,
  choicesOf,
  onChoose,
  logo,
}: Props) {
  const text = useText()
  const [offer, setOffer] = useState<{
    event: CTFtimeEvent
    choices: CTFtimeChoice[]
  }>()
  const [open, setOpen] = useState(false)
  const offeredLogo = useOfferedLogo(offer?.event, logo)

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
            logo={
              offeredLogo.number !== undefined
                ? {
                    competition: logo.competition,
                    choice: logo.choice,
                    offered: offeredLogo.number,
                    isChosen: !hasLogo(logo),
                  }
                : undefined
            }
            isLoading={offeredLogo.isLoading}
            onChoose={(fields, takesLogo) => {
              onChoose(offer.event, fields)
              if (takesLogo && offeredLogo.number !== undefined) {
                logo.onChoose({ event: offeredLogo.number })
              }
              setOpen(false)
            }}
          />
        )}
      </TitledDialog>
    </>
  )
}
