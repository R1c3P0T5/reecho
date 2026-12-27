import { type ReactNode, useId } from "react"

type Props = {
  title: string
  count: number
  /** Stands at the end of the title line. */
  columnTitle?: ReactNode
  children: ReactNode
}

export function CompetitionGroup({
  title,
  count,
  columnTitle,
  children,
}: Props) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col">
      {/* As high as the title of a section beside it, so that the two align. */}
      <header className="@container flex min-h-10 items-center justify-between gap-4 border-transparent border-b pb-1">
        <h2 id={headingId} className="font-semibold">
          {title}{" "}
          <span className="pl-1 font-normal text-muted-foreground tabular-nums">
            {count}
          </span>
        </h2>
        {columnTitle}
      </header>
      {children}
    </section>
  )
}
