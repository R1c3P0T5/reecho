import { type ReactNode, useId } from "react"

type Props = {
  title: string
  /** The button beside the title. */
  action?: ReactNode
  children: ReactNode
}

/** A section beside the main content. */
export function TitledSection({ title, action, children }: Props) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <header className="flex min-h-10 items-center justify-between gap-4 border-b pb-1">
        <h2 id={headingId} className="font-semibold">
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  )
}
