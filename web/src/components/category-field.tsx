import { Autocomplete } from "@base-ui/react/autocomplete"

import { suggestedCategories } from "@/categories"
import { FormField } from "@/components/form-field"
import {
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/components/ui/combobox"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = { categories: string[]; defaultValue?: string }

/** Offers categories and takes a new one. */
export function CategoryField({ categories, defaultValue }: Props) {
  const text = useText()
  return (
    <FormField name="category" label={text.category}>
      {/* Combobox.Root would refuse text that is not in the list. */}
      <Autocomplete.Root
        items={suggestedCategories(categories)}
        defaultValue={defaultValue}
        openOnInputClick
      >
        {/* The trigger of ComboboxInput takes a Tab stop that the arrow keys make needless. */}
        <ComboboxInput
          showTrigger={false}
          autoCapitalize="none"
          spellCheck={false}
          className="h-9 max-md:h-10"
        >
          <ComboboxTrigger className="flex items-center justify-center self-stretch pl-2" />
        </ComboboxInput>
        <ComboboxContent className="data-empty:hidden">
          <ComboboxList className="[scrollbar-width:thin]">
            {(category: string) => (
              <ComboboxItem
                key={category}
                value={category}
                className="wrap-anywhere max-md:min-h-10"
              >
                <UntrustedText>{category}</UntrustedText>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Autocomplete.Root>
    </FormField>
  )
}
