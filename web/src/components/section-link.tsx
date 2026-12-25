import type { ReactNode } from "react"
import { Link, useLocation } from "react-router"

import { showSection } from "@/hooks/use-section-anchors"

type Props = { anchor: string; children: ReactNode }

/** Leads to a section of the page. */
export function SectionLink({ anchor, children }: Props) {
  const { search, state } = useLocation()
  return (
    <Link
      to={{ search, hash: anchor }}
      state={state}
      replace
      // The address may name the section already.
      onClick={() => showSection(anchor)}
      className="rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  )
}
