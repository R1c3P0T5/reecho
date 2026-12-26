import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { XIcon } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"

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
import { isComposing } from "@/shortcut"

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

type InputKeyDown = NonNullable<
  ComponentProps<typeof ComboboxChipsInput>["onKeyDown"]
>

const keepFormAndChips: InputKeyDown = (event) => {
  const input = event.currentTarget
  const isOpen = input.getAttribute("aria-expanded") === "true"
  // Base UI clears the chips on Escape while the list is closed.
  if (event.key === "Escape" && !isOpen) event.preventBaseUIHandler()
  if (event.key !== "Enter" || !input.value || isComposing(event)) return
  // Text that is not chosen would be lost with the submitted form.
  event.preventDefault()
  // Without a match, Base UI would close the list and drop the text.
  if (!input.hasAttribute("aria-activedescendant")) event.preventBaseUIHandler()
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
        // Enter chooses the first match of what is typed.
        autoHighlight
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
                <ComboboxChipsInput
                  className="max-md:h-8"
                  onKeyDown={keepFormAndChips}
                />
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
