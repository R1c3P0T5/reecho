import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { XIcon } from "lucide-react"

import type { Finding } from "@/api"
import { FindingOption } from "@/components/finding-option"
import { FormField } from "@/components/form-field"
import { Button } from "@/components/ui/button"
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox"
import { UntrustedText } from "@/components/untrusted-text"
import { findingLabel } from "@/findings"
import { useText } from "@/i18n/language"

type Props = {
  /** The findings to choose from. */
  findings: Finding[]
  defaultValue?: number[]
  onChange: (numbers: number[]) => void
}

/** Chooses the findings that another one builds on. Its value is their numbers, as text. */
export function BasedOnField({ findings, defaultValue = [], onChange }: Props) {
  const text = useText()
  const chips = useComboboxAnchor()
  const byNumber = new Map(findings.map((each) => [each.number, each]))
  const newestFirst = [...byNumber.keys()].reverse()
  const labelOf = (number: number) => findingLabel(byNumber.get(number), number)

  return (
    <FormField
      name="based_on"
      label={text.basedOnLabel}
      hint={text.basedOnHint}
    >
      <Combobox
        multiple
        items={newestFirst}
        defaultValue={defaultValue}
        onValueChange={onChange}
        itemToStringLabel={labelOf}
      >
        <ComboboxChips ref={chips}>
          <ComboboxValue>
            {(numbers: number[]) => (
              <>
                {numbers.map((number) => (
                  <ComboboxChip
                    key={number}
                    showRemove={false}
                    className="max-w-full pr-0 max-md:h-10"
                  >
                    <span className="truncate">
                      <UntrustedText>{labelOf(number)}</UntrustedText>
                    </span>
                    {/* The one of ComboboxChip has no name. */}
                    <ComboboxPrimitive.ChipRemove
                      render={<Button variant="ghost" size="icon-xs" />}
                      aria-label={text.removeBasis(`#${number}`)}
                      className="max-md:size-10"
                    >
                      <XIcon />
                    </ComboboxPrimitive.ChipRemove>
                  </ComboboxChip>
                ))}
                <ComboboxChipsInput className="max-md:h-8" />
              </>
            )}
          </ComboboxValue>
        </ComboboxChips>
        <ComboboxContent anchor={chips}>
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
