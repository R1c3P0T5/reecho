import type { Finding } from "@/api"
import { FindingOption } from "@/components/finding-option"
import { FormField } from "@/components/form-field"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxList,
} from "@/components/ui/combobox"
import { findingLabel } from "@/findings"
import { useText } from "@/i18n/language"

type Props = {
  name: string
  label: string
  findings: Finding[]
  defaultValue?: number
  /** Asks for a finding where one is required. */
  missing?: string
}

/** Chooses one finding. Its value is the number, as text. */
export function FindingField({
  name,
  label,
  findings,
  defaultValue,
  missing,
}: Props) {
  const text = useText()
  const byNumber = new Map(findings.map((each) => [each.number, each]))
  return (
    <FormField
      name={name}
      label={label}
      validate={(number) => (number ? null : (missing ?? null))}
    >
      <Combobox
        items={[...byNumber.keys()].reverse()}
        defaultValue={defaultValue ?? null}
        itemToStringLabel={(number: number) =>
          findingLabel(byNumber.get(number), number)
        }
      >
        <ComboboxInput
          showClear={missing === undefined}
          aria-required={missing !== undefined}
          className="h-9 max-md:h-10"
        />
        <ComboboxContent>
          <ComboboxEmpty>{text.noSuchFinding}</ComboboxEmpty>
          <ComboboxList>
            {(number: number) => {
              const finding = byNumber.get(number)
              return finding && <FindingOption key={number} finding={finding} />
            }}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </FormField>
  )
}
