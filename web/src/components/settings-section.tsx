import { type ReactNode, useId } from "react"

type Props = {
  title: string
  /** For a heading that takes the focus when an item of the section is gone. */
  headingId?: string
  /** The button beside the title. */
  action?: ReactNode
  children: ReactNode
}

/** A section of the settings of a user or a team. */
export function SettingsSection({ title, headingId, action, children }: Props) {
  const ownId = useId()
  const id = headingId ?? ownId
  return (
    <section
      aria-labelledby={id}
      className="flex max-w-list flex-col gap-2 xl:max-w-none"
    >
      <div className="section-header">
        <h2
          id={id}
          tabIndex={headingId ? -1 : undefined}
          className="font-semibold outline-none"
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
