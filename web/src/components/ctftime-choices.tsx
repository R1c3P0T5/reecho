import { type FormEvent, useState } from "react"

import { CancelButton } from "@/components/cancel-button"
import { CTFtimeLogo } from "@/components/competition-logo"
import { hasLogo, type LogoChoice, LogoPreview } from "@/components/logo-field"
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

type OfferedLogo = {
  competition: Parameters<typeof LogoPreview>[0]["competition"]
  /** What the form holds now. */
  choice: LogoChoice
  /** The number of the event. */
  offered: number
  /** At first. */
  isChosen: boolean
}

type Props = {
  choices: CTFtimeChoice[]
  logo?: OfferedLogo
  /** While the logo of the event is read. */
  isLoading: boolean
  onChoose: (fields: CompetitionField[], takesLogo: boolean) => void
}

/** Selects the values to take over. At first those of the empty fields are selected. */
export function CTFtimeChoices({ choices, logo, isLoading, onChoose }: Props) {
  const text = useText()
  const [chosen, setChosen] = useState(() =>
    choices.filter(({ current }) => !current).map(({ field }) => field)
  )

  const [logoChecked, setLogoChecked] = useState<boolean>()
  const takesLogo = logo !== undefined && (logoChecked ?? logo.isChosen)
  const isEmpty = choices.length === 0 && logo === undefined

  function choose(event: FormEvent) {
    event.preventDefault()
    // A portal hands its events to the parents in React, and a form is one.
    event.stopPropagation()
    onChoose(chosen, takesLogo)
  }

  return (
    <form onSubmit={choose} className="flex min-w-0 flex-col gap-4">
      {isEmpty ? (
        !isLoading && <p>{text.ctftime.nothingNew}</p>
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
          {logo && (
            <li>
              <Label className="items-start gap-3 py-2 font-normal">
                <Checkbox
                  checked={takesLogo}
                  onCheckedChange={setLogoChecked}
                  className="mt-0.5"
                />
                <span className="flex min-w-0 flex-col gap-2">
                  <span className="font-medium">{text.logo.label}</span>
                  <LogoChange {...logo} />
                </span>
              </Label>
            </li>
          )}
        </ul>
      )}
      <div className="flex justify-end gap-2">
        <CancelButton label={text.cancel} />
        {!isEmpty && (
          <Button
            type="submit"
            size="lg"
            disabled={chosen.length === 0 && !takesLogo}
          >
            {text.ctftime.fill}
          </Button>
        )}
      </div>
    </form>
  )
}

function LogoChange({ competition, choice, offered }: OfferedLogo) {
  const text = useText()
  return (
    <span className="flex min-h-12 flex-wrap items-center gap-2">
      <del className="flex no-underline">
        {hasLogo({ competition, choice }) ? (
          <LogoPreview competition={competition} choice={choice} />
        ) : (
          text.noValue
        )}
      </del>
      →
      <ins className="flex no-underline">
        <CTFtimeLogo
          teamId={competition.team}
          number={offered}
          className="h-12 max-w-30 items-center"
        />
      </ins>
    </span>
  )
}
