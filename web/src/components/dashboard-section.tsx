import { type ReactNode, useId } from "react"

type Props = {
  title: string
  /** Sums up the section next to its title. */
  detail?: ReactNode
  controls?: ReactNode
  children: ReactNode
}

export function DashboardSection({ title, detail, controls, children }: Props) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-2"
    >
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={headingId} className="font-semibold text-base">
          {title}
        </h2>
        {detail && (
          <p className="supporting-text text-muted-foreground tabular-nums">
            {detail}
          </p>
        )}
        {controls && <div className="ml-auto">{controls}</div>}
      </div>
      {children}
    </section>
  )
}
