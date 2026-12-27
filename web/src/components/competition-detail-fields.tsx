import {
  type CompetitionFormat,
  type CTFtimeEvent,
  maxDescriptionBytes,
} from "@/api"
import { AddressInput } from "@/components/address-input"
import { FormField } from "@/components/form-field"
import { MarkdownField } from "@/components/markdown-field"
import { NumberInput } from "@/components/number-input"
import { RadioField } from "@/components/radio-field"
import { useText } from "@/i18n/language"
import { normalizeEntered } from "@/local-date-time"

const formats = ["", "jeopardy", "attack_defense", "other"] as const
const maxWeight = 100

/** The field of each error code. */
export const detailFieldOfCode = {
  invalid_weight: "weight",
  invalid_website: "website",
  invalid_ctftime_url: "ctftime",
  invalid_description: "description",
}

export function FormatField({
  defaultValue,
}: {
  defaultValue: CompetitionFormat
}) {
  const text = useText()
  return (
    <RadioField<CompetitionFormat>
      name="format"
      label={text.format}
      options={formats.map((value) => ({
        value,
        label: value ? text.formats[value] : text.unspecifiedFormat,
      }))}
      defaultValue={defaultValue}
    />
  )
}

export function WeightField({ defaultValue }: { defaultValue: number | null }) {
  const text = useText()

  function validate(entered: unknown) {
    const weight = normalizeEntered(String(entered))
    const valid =
      !weight ||
      (/^\d+(\.\d{1,2})?$/.test(weight) && Number(weight) <= maxWeight)
    return valid ? null : text.errors.invalid_weight
  }

  return (
    <FormField name="weight" label={text.weight} validate={validate}>
      <NumberInput defaultValue={defaultValue ?? ""} inputMode="decimal" />
    </FormField>
  )
}

export function WebsiteField({ defaultValue }: { defaultValue: string }) {
  const text = useText()
  return (
    <FormField name="website" label={text.website}>
      <AddressInput defaultValue={defaultValue} />
    </FormField>
  )
}

export function CTFtimeLinkField({ defaultValue }: { defaultValue: string }) {
  return (
    <FormField name="ctftime" label="CTFtime">
      <AddressInput
        defaultValue={defaultValue}
        placeholder="https://ctftime.org/event/1234"
      />
    </FormField>
  )
}

/** What an event has beyond what every competition has. */
export function OfferedDetailFields({ offered }: { offered: CTFtimeEvent }) {
  const text = useText()
  return (
    <>
      <FormatField defaultValue={offered.format} />
      <WeightField defaultValue={offered.weight} />
      <WebsiteField defaultValue={offered.website} />
      <CTFtimeLinkField defaultValue={offered.ctftime_url} />
      <MarkdownField
        name="description"
        label={text.competitionDescription}
        defaultValue={offered.description}
        maxBytes={maxDescriptionBytes}
        headingsBelow={1}
      />
      <p className="text-pretty text-muted-foreground">
        {text.competitionDescriptionHint}
      </p>
    </>
  )
}
