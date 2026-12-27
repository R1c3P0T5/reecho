import { type Ref, useLayoutEffect, useMemo, useRef } from "react"
import { useLocation } from "react-router"

import type { WriteupDocument } from "@/api"
import { Markdown } from "@/components/markdown"
import { WriteupSection } from "@/components/writeup-section"
import { useCompetition } from "@/hooks/use-competition"
import { EagerPictures } from "@/hooks/use-eager-pictures"
import { usePrintTitle } from "@/hooks/use-print-title"
import { SectionAnchors, showSection } from "@/hooks/use-section-anchors"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

/** The writeups of the solved challenges as one text, behind its table of contents. */
export function CollectedWriteups({
  collected,
  ref,
}: {
  collected: WriteupDocument
  ref?: Ref<HTMLElement>
}) {
  const { competition } = useCompetition()
  // A browser names the saved PDF after the title.
  usePrintTitle(
    useText().writeup.list.printTitle(visibleText(competition.name))
  )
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
    // Printing leaves out everything beside it.
    <article
      ref={ref}
      data-print-document
      className="flex min-w-0 flex-col gap-10 print:block print:space-y-10"
    >
      <SectionAnchors value={anchors}>
        <Markdown variant="collection" headingsBelow={1}>
          {contents}
        </Markdown>
      </SectionAnchors>
      {/* Lazy ones would be missing on paper. */}
      <EagerPictures value>
        {sections.map((section) => (
          <WriteupSection key={section.challenge} section={section} />
        ))}
      </EagerPictures>
    </article>
  )
}
