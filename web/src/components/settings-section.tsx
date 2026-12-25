import type { ReactNode } from "react"

type Props = {
  title: string
  headingId: string
  /** The button beside the title. */
  action?: ReactNode
  children: ReactNode
}

/** A section of the settings of a user or a team. */
export function SettingsSection({ title, headingId, action, children }: Props) {
  return (
    <section
      aria-labelledby={headingId}
      className="flex max-w-list flex-col gap-2 xl:max-w-none"
    >
      <div className="section-header">
        <h2
          id={headingId}
          // Takes the focus when an item of the section is gone.
          tabIndex={-1}
          className="font-medium outline-none"
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
