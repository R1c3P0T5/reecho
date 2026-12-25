import { createContext } from "react"

/** The sections of the page that a link such as `#anchor` in its text leads to. */
export const SectionAnchors = createContext<ReadonlySet<string>>(new Set())

export function showSection(anchor: string) {
  const section = document.getElementById(anchor)
  section?.scrollIntoView()
  section?.focus({ preventScroll: true })
}
