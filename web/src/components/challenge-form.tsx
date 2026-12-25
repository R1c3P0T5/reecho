import { Form } from "@base-ui/react/form"
import { useRef } from "react"

import {
  type Attachment,
  type ChallengeDetails,
  maxDescriptionBytes,
  maxPoints,
} from "@/api"
import { knownCategory } from "@/categories"
import { CategoryField } from "@/components/category-field"
import { FailureMessage } from "@/components/failure-message"
import { FormActions } from "@/components/form-actions"
import { FormField } from "@/components/form-field"
import { FormFields } from "@/components/form-fields"
import { MarkdownField } from "@/components/markdown-field"
import { NameField } from "@/components/name-field"
import { OrganizerFilesField } from "@/components/organizer-files-field"
import { Input } from "@/components/ui/input"
import { challengeFields, hasChanges } from "@/edits"
import { useFormSubmit } from "@/hooks/use-form-submit"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { parseOrganizerText } from "@/read-organizer-text"
import { type PickedFile, refusalBeforeSending } from "@/uploads"

type Values = Omit<ChallengeDetails, "points"> & { points: string }

const noDetails: ChallengeDetails = {
  name: "",
  category: "",
  author: "",
  points: null,
  connection: "",
  description: "",
}

type Props = {
  /** What the server has. */
  savedDetails?: ChallengeDetails
  /** What the form starts from. */
  details?: ChallengeDetails
  /** The categories of the other challenges. */
  categories: string[]
  submitLabel: string
  pendingLabel: string
  /** Those of the organizers that the challenge has. */
  attachments?: Attachment[]
  /** The files that saving uploads, which outlast a form that starts anew. */
  files: PickedFile[]
  onFilesChange: (files: PickedFile[]) => void
  onSubmit: (details: ChallengeDetails) => Promise<void>
}

export function ChallengeForm({
  savedDetails = noDetails,
  details = savedDetails,
  categories,
  submitLabel,
  pendingLabel,
  attachments = [],
  files,
  onFilesChange,
  onSubmit,
}: Props) {
  const text = useText()
  const form = useRef<HTMLFormElement>(null)

  function detailsOf(values: Values): ChallengeDetails {
    const points = values.points.trim()
    const category = values.category.trim()
    return {
      ...values,
      points: points ? Number(points) : null,
      category:
        category === details.category
          ? category
          : knownCategory(category, categories),
    }
  }

  const { submit, pending, fieldErrors, formFailure } = useFormSubmit<Values>(
    async (values) => {
      // The field says why one cannot go.
      if (files.some(refusalBeforeSending)) return
      await onSubmit(detailsOf(values))
    },
    {
      invalid_challenge_name: "name",
      invalid_category: "category",
      invalid_author: "author",
      invalid_points: "points",
      invalid_connection: "connection",
      invalid_description: "description",
    }
  )
  useUnsavedInput(() => {
    if (files.length > 0) return true
    if (!form.current) return false
    const values = Object.fromEntries(new FormData(form.current)) as Values
    return hasChanges(challengeFields, savedDetails, detailsOf(values))
  })

  function validatePoints(entered: unknown) {
    const points = String(entered).trim()
    const valid = /^\d*$/.test(points) && Number(points) <= maxPoints
    return valid ? null : text.errors.invalid_points
  }

  return (
    <Form<Values>
      ref={form}
      errors={fieldErrors}
      onFormSubmit={submit}
      className="flex flex-col gap-4"
    >
      <FormFields pending={pending}>
        <NameField
          label={text.challengeName}
          missing={text.challengeNameMissing}
          defaultValue={details.name}
        />
        <div className="grid grid-cols-2 items-start gap-4">
          <CategoryField
            categories={categories}
            defaultValue={details.category}
          />
          <FormField
            name="points"
            label={text.points}
            validate={validatePoints}
          >
            <Input
              defaultValue={details.points ?? ""}
              inputMode="numeric"
              autoComplete="off"
              className="h-9 tabular-nums"
            />
          </FormField>
        </div>
        <FormField name="author" label={text.author}>
          <Input
            defaultValue={details.author}
            autoComplete="off"
            className="h-9"
          />
        </FormField>
        <FormField
          name="connection"
          label={text.connection}
          hint={text.connectionHint}
        >
          <Input
            defaultValue={details.connection}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-9"
          />
        </FormField>
        <MarkdownField
          name="description"
          label={text.description}
          defaultValue={details.description}
          maxBytes={maxDescriptionBytes}
          parse={parseOrganizerText}
          headingsBelow={2}
        />
        <OrganizerFilesField
          attachments={attachments}
          files={files}
          onChange={onFilesChange}
          takesVersions
        />
      </FormFields>
      {formFailure && <FailureMessage failure={formFailure} />}
      <FormActions
        submitLabel={submitLabel}
        pendingLabel={pendingLabel}
        pending={pending}
      />
    </Form>
  )
}
