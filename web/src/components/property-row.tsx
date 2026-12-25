import type { ReactNode } from "react"

type Props = { name: string; children: ReactNode }

/** A property and its value, in a `dl`. */
export function PropertyRow({ name, children }: Props) {
  return (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-center gap-x-3">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="wrap-anywhere flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        {children}
      </dd>
    </div>
  )
}
