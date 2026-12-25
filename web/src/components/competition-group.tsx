import { type ReactNode, useId } from "react"

type Props = { title: string; count: number; children: ReactNode }

export function CompetitionGroup({ title, count, children }: Props) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col">
      {/* As high as the title of a section beside it, so that the two align. */}
      <header className="flex min-h-10 items-center border-transparent border-b pb-1">
        <h2 id={headingId} className="font-semibold">
          {title}{" "}
          <span className="pl-1 font-normal text-muted-foreground tabular-nums">
            {count}
          </span>
        </h2>
      </header>
      {children}
    </section>
  )
}
