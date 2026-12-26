import type { BoardChallenge } from "@/api"
import { ChipsField } from "@/components/chips-field"
import { ComboboxItem } from "@/components/ui/combobox"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

type Props = {
  hint: string
  /** The challenges to choose from. */
  challenges: readonly BoardChallenge[]
  /** The IDs of the linked ones. */
  value: string[]
  onChange: (ids: string[]) => void
}

export function LinkedChallengesField({
  hint,
  challenges,
  value,
  onChange,
}: Props) {
  const text = useText().announcements
  const byId = new Map(challenges.map((each) => [each.id, each]))
  const nameOf = (id: string) => byId.get(id)?.name ?? id

  return (
    <ChipsField
      name="challenges"
      label={text.challenges}
      hint={hint}
      items={[...byId.keys()]}
      value={value}
      onChange={onChange}
      labelOf={nameOf}
      removeLabel={(id) => text.unlink(visibleText(nameOf(id)))}
      empty={text.noSuchChallenge}
    >
      {(id) => (
        <ComboboxItem key={id} value={id} className="max-md:min-h-10">
          <span className="wrap-anywhere min-w-0 flex-1">
            <UntrustedText>{nameOf(id)}</UntrustedText>
          </span>
          <span className="wrap-anywhere max-w-1/3 text-muted-foreground">
            <UntrustedText>{byId.get(id)?.category ?? ""}</UntrustedText>
          </span>
        </ComboboxItem>
      )}
    </ChipsField>
  )
}
