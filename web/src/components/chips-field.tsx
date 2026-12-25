import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { XIcon } from "lucide-react"
import type { ReactNode } from "react"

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

type Props<Item> = {
  name: string
  label: string
  hint: string
  items: Item[]
  /** Leave unset for a field that keeps its own value. */
  value?: Item[]
  defaultValue?: Item[]
  onChange?: (chosen: Item[]) => void
  /** The name of an item, which its chip shows and typing matches. */
  labelOf: (item: Item) => string
  removeLabel: (item: Item) => string
  /** What to say when typing matches none. */
  empty: string
  /** An entry of the list, with the item as its key and value. */
  children: (item: Item) => ReactNode
}

/** Chooses several items by typing, each shown as a chip. Its value is the items, as text. */
export function ChipsField<Item extends string | number>({
  name,
  label,
  hint,
  items,
  value,
  defaultValue,
  onChange,
  labelOf,
  removeLabel,
  empty,
  children,
}: Props<Item>) {
  const chips = useComboboxAnchor()

  return (
    <FormField name={name} label={label} hint={hint}>
      <Combobox
        multiple
        items={items}
        value={value}
        defaultValue={defaultValue}
        onValueChange={onChange}
        itemToStringLabel={labelOf}
      >
        <ComboboxChips ref={chips}>
          <ComboboxValue>
            {(chosen: Item[]) => (
              <>
                {chosen.map((item) => (
                  <ComboboxChip
                    key={item}
                    showRemove={false}
                    className="max-w-full pr-0 max-md:h-10"
                  >
                    <span className="truncate">
                      <UntrustedText>{labelOf(item)}</UntrustedText>
                    </span>
                    {/* The one of ComboboxChip has no name. */}
                    <ComboboxPrimitive.ChipRemove
                      render={<Button variant="ghost" size="icon-xs" />}
                      aria-label={removeLabel(item)}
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
          <ComboboxEmpty>{empty}</ComboboxEmpty>
          <ComboboxList>{children}</ComboboxList>
        </ComboboxContent>
      </Combobox>
    </FormField>
  )
}
