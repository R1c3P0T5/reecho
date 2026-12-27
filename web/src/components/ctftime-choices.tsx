import { type FormEvent, useState } from "react"

import { CancelButton } from "@/components/cancel-button"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { ValueChange } from "@/components/value-change"
import type { CompetitionField } from "@/edits"
import { useText } from "@/i18n/language"

export type CTFtimeChoice = {
  field: CompetitionField
  label: string
  /** As a person reads them, empty where there is none. */
  current: string
  offered: string
}

type Props = {
  choices: CTFtimeChoice[]
  onChoose: (fields: CompetitionField[]) => void
}

/** Selects the values to take over. At first those of the empty fields are selected. */
export function CTFtimeChoices({ choices, onChoose }: Props) {
  const text = useText()
  const [chosen, setChosen] = useState(() =>
    choices.filter(({ current }) => !current).map(({ field }) => field)
  )

  function choose(event: FormEvent) {
    event.preventDefault()
    // A portal hands its events to the parents in React, and a form is one.
    event.stopPropagation()
    onChoose(chosen)
  }

  return (
    <form onSubmit={choose} className="flex min-w-0 flex-col gap-4">
      {choices.length === 0 ? (
        <p>{text.ctftime.nothingNew}</p>
      ) : (
        <ul className="divide-y border-y">
          {choices.map(({ field, label, current, offered }) => (
            <li key={field}>
              <Label className="items-start gap-3 py-2 font-normal">
                <Checkbox
                  checked={chosen.includes(field)}
                  onCheckedChange={(checked) =>
                    setChosen(
                      checked
                        ? [...chosen, field]
                        : chosen.filter((other) => other !== field)
                    )
                  }
                  className="mt-0.5"
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium">{label}</span>
                  <span className="line-clamp-4 leading-5">
                    <ValueChange from={current} to={offered} />
                  </span>
                </span>
              </Label>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end gap-2">
        <CancelButton label={text.cancel} />
        {choices.length > 0 && (
          <Button type="submit" size="lg" disabled={chosen.length === 0}>
            {text.ctftime.fill}
          </Button>
        )}
      </div>
    </form>
  )
}
