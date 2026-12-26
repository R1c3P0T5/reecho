import type { ReactNode } from "react"

type Props = {
  viewChoice: ReactNode
  newFinding: ReactNode
  /** The tools of the view, which wrap beside the button and do not move it. */
  children?: ReactNode
}

/** The header of the list and of the map, with the button at the same place in both. */
export function FindingViewHeader({ viewChoice, newFinding, children }: Props) {
  return (
    <header className="flex min-h-9 flex-wrap items-start gap-x-4 gap-y-2">
      <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-2 has-[>:nth-child(2)]:min-w-64">
        {viewChoice}
        {children}
      </div>
      {newFinding}
    </header>
  )
}
