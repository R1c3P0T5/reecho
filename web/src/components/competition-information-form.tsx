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
  type CTFtimeEvent,
  maxDescriptionBytes,
} from "@/api"
import {
  type BasicValues,
  basicFieldOfCode,
  CompetitionNameFields,
  CompetitionTimeFields,
  readBasics,
} from "@/components/competition-basic-fields"
import {
  CTFtimeLinkField,
  detailFieldOfCode,
  FormatField,
  WebsiteField,
  WeightField,
} from "@/components/competition-detail-fields"
import { CTFtimeImport } from "@/components/ctftime-import"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { LinksField } from "@/components/links-field"
import { LogoField } from "@/components/logo-field"
import { MarkdownField } from "@/components/markdown-field"
import { NumberInput } from "@/components/number-input"
import { Input } from "@/components/ui/input"
import { ctftimeChoices } from "@/ctftime-choices"
import { competitionFields, hasChanges } from "@/edits"
import { type EnteredLink, enterLink, readLinks } from "@/entered-links"
import { useFilledFields } from "@/hooks/use-filled-fields"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { normalizeEntered } from "@/local-date-time"

const maxTeamSize = 10_000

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
  /** The logo is sent apart from the other fields. */
  logo: ComponentProps<typeof LogoField>
  onSubmit: (details: CompetitionInformation) => Promise<void>
}

export function CompetitionInformationForm({
  teamId,
  savedDetails,
  details,
  logo,
  onSubmit,
}: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)
  const [links, setLinks] = useState(() => details.links.map(enterLink))
  const { shown, keyOf, fill } = useFilledFields(details)
  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    (values) => onSubmit(readInformation(values, links, details)),
    {
      ...basicFieldOfCode,
      ...detailFieldOfCode,
      invalid_team_size: "size",
      invalid_flag_format: "flags",
    }
  )
  useUnsavedInput(() => {
    if (logo.choice !== undefined) return true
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

  const choicesOf = (event: CTFtimeEvent) =>
    ctftimeChoices(event, new FormData(form.current ?? undefined), text)

  return (
    <>
      <div inert={pending}>
        <CTFtimeImport
          defaultEvent={details.ctftime_url}
          choicesOf={choicesOf}
          onChoose={fill}
          logo={logo}
        />
      </div>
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
              <CompetitionNameFields
                teamId={teamId}
                details={shown}
                keys={{ name: keyOf("name") }}
              />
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
                  className="font-mono"
                />
              </FormField>
              <LogoField {...logo} />
            </div>
            <div className="flex min-w-0 flex-col gap-8 xl:col-start-2 xl:row-span-2 xl:row-start-1">
              <FieldSection title={text.scheduleAndFormat}>
                <CompetitionTimeFields
                  details={shown}
                  keys={{
                    starts_at: keyOf("starts_at"),
                    ends_at: keyOf("ends_at"),
                  }}
                />
                <FormatField
                  key={keyOf("format")}
                  defaultValue={shown.format}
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
                  <WeightField
                    key={keyOf("weight")}
                    defaultValue={shown.weight}
                  />
                </div>
              </FieldSection>
              <FieldSection title={text.links}>
                <WebsiteField
                  key={keyOf("website")}
                  defaultValue={shown.website}
                />
                <CTFtimeLinkField
                  key={keyOf("ctftime_url")}
                  defaultValue={shown.ctftime_url}
                />
                <LinksField links={links} onChange={setLinks} />
              </FieldSection>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <MarkdownField
                key={keyOf("description")}
                name="description"
                label={text.competitionDescription}
                defaultValue={shown.description}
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
    </>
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
