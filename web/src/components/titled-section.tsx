import { type ReactNode, useId } from "react"

type Props = {
  title: string
  /** For a heading that takes the focus. */
  headingId?: string
  /** The button beside the title. */
  action?: ReactNode
  children: ReactNode
}

/** A section beside the main content. */
export function TitledSection({ title, headingId, action, children }: Props) {
  const ownId = useId()
  const id = headingId ?? ownId
  return (
    <section aria-labelledby={id} className="min-w-0">
      <header className="flex min-h-10 items-center justify-between gap-4 border-b pb-1">
        <h2
          id={id}
          tabIndex={headingId ? -1 : undefined}
          className="font-semibold outline-none"
        >
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  )
}
