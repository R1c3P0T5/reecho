import { type ReactNode, useId } from "react"

import type { Conflict } from "@/edits"
import { useText } from "@/i18n/language"

const focus = (heading: HTMLHeadingElement | null) => heading?.focus()

type Props<Field extends string> = {
  title: string
  conflict: Pick<Conflict<Record<Field, unknown>>, "otherChanges" | "replaced">
  labels: Record<Field, string>
  showChange: (field: Field) => ReactNode
}

/** Shows what others changed during an edit, and which of it the next save replaces. */
export function EditConflict<Field extends string>({
  title,
  conflict,
  labels,
  showChange,
}: Props<Field>) {
  const text = useText()
  const headingId = useId()
  const { otherChanges, replaced } = conflict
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
          {title}
        </h3>
        <p className="text-pretty">{text.editConflict.detail}</p>
      </div>
      <dl className="flex flex-col gap-3">
        {otherChanges.map((field) => (
          <div key={field}>
            <dt className="font-medium">{labels[field]}</dt>
            <dd className="flex flex-col gap-1">
              {showChange(field)}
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
