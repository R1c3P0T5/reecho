import { type ReactNode, useId } from "react"

type Props = {
  title: string
  /** List items. */
  children: ReactNode
}

export function SidebarSection({ title, children }: Props) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="sidebar-open:opacity-100 truncate px-2.5 pb-1 text-muted-foreground text-xs opacity-0 transition-opacity motion-reduce:transition-none"
      >
        {title}
      </h2>
      <ul>{children}</ul>
    </section>
  )
}
