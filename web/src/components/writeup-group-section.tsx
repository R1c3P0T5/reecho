import { type ReactNode, useId } from "react"

// Stays the same function, so that it runs when the section appears and not on every render.
const focus = (heading: HTMLHeadingElement | null) => heading?.focus()

type Props = {
  title: string
  count: number
  /** A link has led to this group, so its heading takes the focus. */
  isAsked: boolean
  /** The rows. */
  children: ReactNode
}

/** A group of writeups under its heading. */
export function WriteupGroupSection({
  title,
  count,
  isAsked,
  children,
}: Props) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2
        id={id}
        ref={isAsked ? focus : undefined}
        tabIndex={-1}
        className="scroll-mt-16 self-start rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {title}{" "}
        <span className="font-normal text-muted-foreground tabular-nums">
          {count}
        </span>
      </h2>
      <ul className="divide-y border-y">{children}</ul>
    </section>
  )
}
