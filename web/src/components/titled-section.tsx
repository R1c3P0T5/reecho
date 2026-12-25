import { type ReactNode, useId } from "react"

type Props = {
  title: string
  /** Of the items of the section. */
  count?: number
  /** For a heading that takes the focus. */
  headingId?: string
  /** The button beside the title. */
  action?: ReactNode
  children: ReactNode
}

/** A section beside the main content. */
export function TitledSection({
  title,
  count,
  headingId,
  action,
  children,
}: Props) {
  const ownId = useId()
  const id = headingId ?? ownId
  return (
    <section aria-labelledby={id} className="min-w-0">
      <header className="flex min-h-10 items-center justify-between gap-4 border-b pb-1">
        <h2
          id={id}
          tabIndex={headingId ? -1 : undefined}
          className="scroll-mt-4 rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:scroll-mt-16"
        >
          {title}
          {count !== undefined && (
            <>
              {" "}
              <span className="pl-1 font-normal text-muted-foreground tabular-nums">
                {count}
              </span>
            </>
          )}
        </h2>
        {action}
      </header>
      {children}
    </section>
  )
}
