import type { FullChallenge } from "@/api"
import { FlagForm } from "@/components/flag-form"
import { InPlaceForm } from "@/components/in-place-form"
import { flagElement } from "@/flags"
import { useCompetition } from "@/hooks/use-competition"
import { useFlagControl } from "@/hooks/use-flag-control"
import { useText } from "@/i18n/language"

type Props = {
  challenge: FullChallenge
  /** The button that opened the form. */
  button: () => HTMLElement | null
}

export function NewFlag({ challenge, button }: Props) {
  const text = useText()
  const { competition } = useCompetition()
  const { closeFlagForm, savedFlag, save } = useFlagControl()
  return (
    <InPlaceForm
      label={text.newFlag}
      onClose={closeFlagForm}
      elementToFocus={() => {
        const saved = savedFlag()
        return saved ? flagElement(saved) : button()
      }}
    >
      <FlagForm
        challenge={challenge}
        format={competition.flag_format}
        onSubmit={save}
      />
    </InPlaceForm>
  )
}
