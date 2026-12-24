import { useId } from "react"

import type { ChallengeDetails } from "@/api"
import type { Conflict, Field } from "@/challenge-edit"
import { DescriptionChange } from "@/components/description-change"
import { ValueChange } from "@/components/value-change"
import { useText } from "@/i18n/language"

const focus = (heading: HTMLHeadingElement | null) => heading?.focus()

type Props = { conflict: Conflict }

/** Shows what others changed during an edit, and which of it the next save replaces. */
export function EditConflict({ conflict }: Props) {
  const text = useText()
  const headingId = useId()
  const { before, after, otherChanges, replaced } = conflict
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-md border border-input p-3"
    >
      <div>
        <h3
          id={headingId}
          ref={focus}
          tabIndex={-1}
          className="font-medium outline-none"
        >
          {text.editConflict.title}
        </h3>
        <p className="text-pretty">{text.editConflict.detail}</p>
      </div>
      <dl className="flex flex-col gap-3">
        {otherChanges.map((field) => (
          <div key={field}>
            <dt className="font-medium">
              {text[field === "name" ? "challengeName" : field]}
            </dt>
            <dd className="flex flex-col gap-1">
              <FieldChange field={field} before={before} after={after} />
              <p className="text-muted-foreground">
                {replaced.includes(field)
                  ? text.editConflict.replaced
                  : text.editConflict.applied}
              </p>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

type FieldChangeProps = {
  field: Field
  before: ChallengeDetails
  after: ChallengeDetails
}

function FieldChange({ field, before, after }: FieldChangeProps) {
  if (field === "description") {
    return (
      <DescriptionChange
        before={before.description}
        after={after.description}
      />
    )
  }
  return <ValueChange from={before[field]} to={after[field]} />
}
