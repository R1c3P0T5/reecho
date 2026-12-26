import { type ReactNode, useId } from "react"

type Props = {
  title: string
  count: number
  /** The rows. */
  children: ReactNode
}

/** A group of writeups under its heading. */
export function WriteupGroupSection({ title, count, children }: Props) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="font-semibold">
        {title}{" "}
        <span className="font-normal text-muted-foreground tabular-nums">
          {count}
        </span>
      </h2>
      <ul className="divide-y border-y">{children}</ul>
    </section>
  )
}
