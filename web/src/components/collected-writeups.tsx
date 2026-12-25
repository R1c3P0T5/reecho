import { useLayoutEffect, useMemo, useRef } from "react"
import { useLocation } from "react-router"

import type { WriteupDocument } from "@/api"
import { Markdown } from "@/components/markdown"
import { WriteupSection } from "@/components/writeup-section"
import { SectionAnchors, showSection } from "@/hooks/use-section-anchors"

/** The writeups of the solved challenges as one text, behind its table of contents. */
export function CollectedWriteups({
  collected,
}: {
  collected: WriteupDocument
}) {
  const { contents, sections } = collected
  const anchors = useMemo(
    () => new Set(sections.map(({ anchor }) => anchor)),
    [sections]
  )
  // A link to a section can open the page.
  const { hash } = useLocation()
  const opened = useRef(hash)
  useLayoutEffect(() => showSection(opened.current.slice(1)), [])
  return (
    <article className="flex min-w-0 flex-col gap-10">
      <SectionAnchors value={anchors}>
        <Markdown variant="collection" headingsBelow={1}>
          {contents}
        </Markdown>
      </SectionAnchors>
      {sections.map((section) => (
        <WriteupSection key={section.challenge} section={section} />
      ))}
    </article>
  )
}
