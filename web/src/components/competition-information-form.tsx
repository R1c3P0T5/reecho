import { Form } from "@base-ui/react/form"
import {
  type ComponentProps,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react"

import {
  type CompetitionFormat,
  type CompetitionInformation,
  maxDescriptionBytes,
} from "@/api"
import {
  type BasicValues,
  basicFieldOfCode,
  CompetitionNameFields,
  CompetitionTimeFields,
  readBasics,
} from "@/components/competition-basic-fields"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { LinksField } from "@/components/links-field"
import { MarkdownField } from "@/components/markdown-field"
import { RadioField } from "@/components/radio-field"
import { Input } from "@/components/ui/input"
import { competitionFields, hasChanges } from "@/edits"
import { type EnteredLink, enterLink, readLinks } from "@/entered-links"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { normalizeEntered } from "@/local-date-time"

const formats = ["", "jeopardy", "attack_defense", "other"] as const
const maxTeamSize = 10_000
const maxWeight = 100

type Values = BasicValues & {
  format: CompetitionFormat
  size: string
  weight: string
  flags: string
  website: string
  ctftime: string
  description: string
}

const readNumber = (entered: string) => {
  const number = normalizeEntered(entered)
  return number ? Number(number) : null
}

const readInformation = (
  values: Values,
  links: EnteredLink[],
  original: CompetitionInformation
): CompetitionInformation => ({
  ...readBasics(values, original),
  format: values.format,
  team_size: readNumber(values.size),
  weight: readNumber(values.weight),
  flag_format: values.flags,
  website: values.website,
  ctftime_url: values.ctftime,
  links: readLinks(links),
  description: values.description,
})

type Props = {
  teamId: string
  /** What the server has. */
  savedDetails: CompetitionInformation
  /** What the form starts from. */
  details: CompetitionInformation
  onSubmit: (details: CompetitionInformation) => Promise<void>
}

export function CompetitionInformationForm({
  teamId,
  savedDetails,
  details,
  onSubmit,
}: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  const [links, setLinks] = useState(() => details.links.map(enterLink))
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    (values) => onSubmit(readInformation(values, links, details)),
    {
      ...basicFieldOfCode,
      invalid_team_size: "size",
      invalid_weight: "weight",
      invalid_flag_format: "flags",
      invalid_website: "website",
      invalid_ctftime_url: "ctftime",
      invalid_description: "description",
    }
  )
  useUnsavedInput(() => {
    if (!form.current) return false
    const data = Object.fromEntries(new FormData(form.current))
    const entered = readInformation(data as Values, links, savedDetails)
    return hasChanges(competitionFields, savedDetails, entered)
  })

  function validateSize(entered: unknown) {
    const size = normalizeEntered(String(entered))
    const valid =
      !size ||
      (/^\d+$/.test(size) && Number(size) >= 1 && Number(size) <= maxTeamSize)
    return valid ? null : text.errors.invalid_team_size
  }

  function validateWeight(entered: unknown) {
    const weight = normalizeEntered(String(entered))
    const valid =
      !weight ||
      (/^\d+(\.\d{1,2})?$/.test(weight) && Number(weight) <= maxWeight)
    return valid ? null : text.errors.invalid_weight
  }

  return (
    <Form<Values>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex min-w-0 flex-col gap-4"
    >
      <FormFields pending={pending}>
        {/* The columns of the page. */}
        <div className="page-split xl:grid-rows-[auto_1fr]">
          <div className="flex min-w-0 flex-col gap-4">
            <CompetitionNameFields teamId={teamId} details={details} />
            <FormField
              name="flags"
              label={text.flagFormat}
              hint={text.flagFormatHint}
            >
              <Input
                defaultValue={details.flag_format}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="h-9 font-mono"
              />
            </FormField>
          </div>
          <div className="flex min-w-0 flex-col gap-8 xl:col-start-2 xl:row-span-2 xl:row-start-1">
            <FieldSection title={text.scheduleAndFormat}>
              <CompetitionTimeFields details={details} />
              <RadioField<CompetitionFormat>
                name="format"
                label={text.format}
                options={formats.map((value) => ({
                  value,
                  label: value ? text.formats[value] : text.unspecifiedFormat,
                }))}
                defaultValue={details.format}
              />
              <div className="grid grid-cols-2 items-start gap-4">
                <FormField
                  name="size"
                  label={text.teamSize}
                  validate={validateSize}
                >
                  <NumberInput
                    defaultValue={details.team_size ?? ""}
                    inputMode="numeric"
                  />
                </FormField>
                <FormField
                  name="weight"
                  label={text.weight}
                  validate={validateWeight}
                >
                  <NumberInput
                    defaultValue={details.weight ?? ""}
                    inputMode="decimal"
                  />
                </FormField>
              </div>
            </FieldSection>
            <FieldSection title={text.links}>
              <FormField name="website" label={text.website}>
                <AddressInput defaultValue={details.website} />
              </FormField>
              <FormField name="ctftime" label="CTFtime">
                <AddressInput
                  defaultValue={details.ctftime_url}
                  placeholder="https://ctftime.org/event/1234"
                />
              </FormField>
              <LinksField links={links} onChange={setLinks} />
            </FieldSection>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <MarkdownField
              name="description"
              label={text.competitionDescription}
              defaultValue={details.description}
              maxBytes={maxDescriptionBytes}
              headingsBelow={2}
            />
            <p className="text-pretty text-muted-foreground">
              {text.competitionDescriptionHint}
            </p>
          </div>
        </div>
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={pending}
      />
    </Form>
  )
}

type FieldSectionProps = { title: string; children: ReactNode }

function FieldSection({ title, children }: FieldSectionProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="border-b pb-1 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

const NumberInput = (props: ComponentProps<typeof Input>) => (
  <Input autoComplete="off" className="h-9 tabular-nums" {...props} />
)

const AddressInput = (props: ComponentProps<typeof Input>) => (
  <Input
    placeholder="https://"
    inputMode="url"
    autoComplete="off"
    autoCapitalize="none"
    spellCheck={false}
    className="h-9"
    {...props}
  />
)
