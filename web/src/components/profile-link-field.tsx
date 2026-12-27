import { Field } from "@base-ui/react/field"
import { XIcon } from "lucide-react"
import type { Ref } from "react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { isLinkAddress } from "@/entered-links"
import { useText } from "@/i18n/language"

type Props = {
  /** Counts from 1. */
  number: number
  name: string
  address: string
  /** The number of an earlier row with the same link. */
  sameAs?: number
  inputRef: Ref<HTMLInputElement>
  onChange: (address: string) => void
  onRemove: () => void
}

export function ProfileLinkField({
  number,
  name,
  address,
  sameAs,
  inputRef,
  onChange,
  onRemove,
}: Props) {
  const text = useText()

  function validate() {
    const entered = address.trim()
    if (!entered) return null
    if (!isLinkAddress(entered)) return text.linkAddressInvalid
    return sameAs ? text.profile.sameLink(sameAs) : null
  }

  return (
    <Field.Root name={name} validate={validate} className="flex flex-col gap-2">
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          aria-label={text.profile.link(number)}
          value={address}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={text.removeLink(number)}
            onClick={onRemove}
          >
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <Field.Error className="text-destructive" />
    </Field.Root>
  )
}
