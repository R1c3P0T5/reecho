import type { Finding } from "@/api"
import { ChipsField } from "@/components/chips-field"
import { FindingOption } from "@/components/finding-option"
import { findingLabel } from "@/findings"
import { useText } from "@/i18n/language"

type Props = {
  /** The findings to choose from. */
  findings: Finding[]
  hint: string
  defaultValue?: number[]
  onChange?: (numbers: number[]) => void
}

/** Chooses the findings that something builds on. Its value is their numbers, as text. */
export function BasedOnField({
  findings,
  hint,
  defaultValue = [],
  onChange,
}: Props) {
  const text = useText()
  const byNumber = new Map(findings.map((each) => [each.number, each]))

  return (
    <ChipsField
      name="based_on"
      label={text.basedOnLabel}
      hint={hint}
      // The newest first.
      items={[...byNumber.keys()].reverse()}
      defaultValue={defaultValue}
      onChange={onChange}
      labelOf={(number) => findingLabel(byNumber.get(number), number)}
      removeLabel={(number) => text.removeBasis(`#${number}`)}
      empty={text.noSuchFinding}
    >
      {(number) => {
        const finding = byNumber.get(number)
        return finding && <FindingOption key={number} finding={finding} />
      }}
    </ChipsField>
  )
}
