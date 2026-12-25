import { type ReactNode, useRef } from "react"

import type { ChallengeState } from "@/api"
import { useKeptScroll } from "@/hooks/use-kept-scroll"

type Props = {
  state: ChallengeState
  /** The cards as list items. */
  children: ReactNode
}

export function ColumnCards({ state, children }: Props) {
  const list = useRef<HTMLUListElement>(null)
  useKeptScroll(list, state)
  return (
    <ul
      ref={list}
      className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-4"
    >
      {children}
    </ul>
  )
}
