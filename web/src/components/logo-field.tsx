import { UploadIcon } from "lucide-react"
import { useId, useRef, useState } from "react"

import { type Competition, maxLogoBytes } from "@/api"
import { ChosenLogo, CompetitionLogo } from "@/components/competition-logo"
import { Button } from "@/components/ui/button"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

/** A file replaces the logo, null removes it, undefined leaves it. */
export type LogoChoice = File | null | undefined

type Props = {
  /** As the server has it. */
  competition: Pick<Competition, "id" | "logo">
  choice: LogoChoice
  onChoose: (choice: LogoChoice) => void
}

export function LogoField({ competition, choice, onChoose }: Props) {
  const text = useText()
  const input = useRef<HTMLInputElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const [isTooLarge, setIsTooLarge] = useState(false)
  const labelId = useId()
  const errorId = useId()
  const hasLogo =
    choice === undefined ? competition.logo !== null : choice !== null

  function choose(file: File | undefined) {
    if (!file) return
    const tooLarge = file.size > maxLogoBytes
    setIsTooLarge(tooLarge)
    if (!tooLarge) onChoose(file)
  }

  function remove() {
    chooseButton.current?.focus()
    setIsTooLarge(false)
    onChoose(competition.logo ? null : undefined)
  }

  return (
    <fieldset aria-labelledby={labelId} className="flex min-w-0 flex-col gap-2">
      <span id={labelId} className="font-medium leading-none">
        {text.logo.label}
      </span>
      {/* As high as the logo, so that nothing below moves. */}
      <div className="flex min-h-12 flex-wrap items-center gap-2">
        {choice === undefined && (
          <CompetitionLogo
            competition={competition}
            className="mr-1 h-12 max-w-30 items-center"
          />
        )}
        {choice && (
          <ChosenLogo
            // A new canvas for every file.
            key={`${choice.name} ${choice.size} ${choice.lastModified}`}
            file={choice}
            className="mr-1 h-12 max-w-30 items-center"
          />
        )}
        {choice && (
          <span className="wrap-anywhere mr-1 min-w-0">
            <UntrustedText>{choice.name}</UntrustedText>
          </span>
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/gif"
          hidden
          onChange={({ target }) => {
            choose(target.files?.[0])
            // Else choosing the same file again changes nothing.
            target.value = ""
          }}
        />
        <Button
          ref={chooseButton}
          variant="secondary"
          aria-describedby={isTooLarge ? errorId : undefined}
          onClick={() => input.current?.click()}
        >
          <UploadIcon data-icon="inline-start" />
          {hasLogo ? text.logo.replace : text.logo.upload}
        </Button>
        {hasLogo && (
          <Button variant="ghost" onClick={remove}>
            {text.logo.remove}
          </Button>
        )}
      </div>
      {isTooLarge && (
        <p id={errorId} role="alert" className="text-destructive">
          {text.errors.logo_too_large}
        </p>
      )}
    </fieldset>
  )
}
