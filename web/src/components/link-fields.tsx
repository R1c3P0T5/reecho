import { Field } from "@base-ui/react/field"
import { cn } from "cn"
import { XIcon } from "lucide-react"
import type { Ref } from "react"

import type { CompetitionLink } from "@/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  type EnteredLink,
  isEmptyLink,
  isLinkAddress,
  isLinkLabel,
  isLongLinkLabel,
  maxLabelCharacters,
} from "@/entered-links"
import { useText } from "@/i18n/language"

type Props = {
  link: EnteredLink
  /** Counts from 1. */
  number: number
  labelRef: Ref<HTMLInputElement>
  onChange: (changed: Partial<CompetitionLink>) => void
  onRemove: () => void
}

/** One row. Where rows are one line high, only the first shows the labels. */
export function LinkFields({
  link,
  number,
  labelRef,
  onChange,
  onRemove,
}: Props) {
  const text = useText()
  const labelClass = cn(number > 1 && "@md:sr-only")

  // An empty row is left out.
  function validateLabel() {
    const label = link.label.trim()
    if (isEmptyLink(link)) return null
    if (isLongLinkLabel(label)) return text.linkLabelTooLong(maxLabelCharacters)
    return isLinkLabel(label) ? null : text.linkLabelMissing
  }

  function validateAddress() {
    return isEmptyLink(link) || isLinkAddress(link.url.trim())
      ? null
      : text.linkAddressInvalid
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 @md:grid-cols-[12rem_minmax(0,1fr)_auto]">
      <Field.Root
        name={`link-${link.key}-label`}
        validate={validateLabel}
        className="relative flex flex-col gap-2"
      >
        <Field.Label render={<Label className={labelClass} />}>
          {text.linkLabel}
          <span className="sr-only"> {number}</span>
        </Field.Label>
        <Input
          ref={labelRef}
          value={link.label}
          onChange={(event) => onChange({ label: event.target.value })}
          autoComplete="off"
          className="h-9"
        />
        <Field.Error className="text-destructive" />
      </Field.Root>
      <Field.Root
        name={`link-${link.key}-address`}
        validate={validateAddress}
        className="relative flex flex-col gap-2 @max-md:col-span-2 @max-md:row-start-2"
      >
        <Field.Label render={<Label className={labelClass} />}>
          {text.linkAddress}
          <span className="sr-only"> {number}</span>
        </Field.Label>
        <Input
          value={link.url}
          onChange={(event) => onChange({ url: event.target.value })}
          placeholder="https://"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-9"
        />
        <Field.Error className="text-destructive" />
      </Field.Root>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={text.removeLink(number)}
        // Level with the input below the label.
        className={cn("mt-5.5", number > 1 && "@md:mt-0")}
        onClick={onRemove}
      >
        <XIcon />
      </Button>
    </div>
  )
}
