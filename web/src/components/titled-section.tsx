import { type ReactNode, useId } from "react"

type Props = { title: string; children: ReactNode }

/** A section beside the main content. */
export function TitledSection({ title, children }: Props) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <h2
        id={headingId}
        className="flex min-h-10 items-center border-b pb-1 font-semibold"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}
