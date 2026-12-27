import { useMemo } from "react"

import type { WriteupDocumentSection } from "@/api"
import { Markdown } from "@/components/markdown"
import { TextPictures } from "@/hooks/use-text-picture"
import { parseOrganizerText } from "@/read-organizer-text"

/** The part of the collected writeups with one challenge. */
export function WriteupSection({
  section,
}: {
  section: WriteupDocumentSection
}) {
  const { anchor, category_heading: category, text } = section
  const pictures = useMemo(
    () =>
      section.pictures.map((picture) => ({
        ...picture,
        src: picture.address,
      })),
    [section.pictures]
  )
  return (
    <section
      id={anchor}
      tabIndex={-1}
      className="flex scroll-mt-16 flex-col gap-6 outline-none [contain-intrinsic-size:auto_40rem] [content-visibility:auto] print:block print:space-y-6 print:[content-visibility:visible]"
    >
      {category && (
        <Markdown variant="collection" headingsBelow={1}>
          {category}
        </Markdown>
      )}
      <TextPictures value={pictures}>
        {/* A viewer of the downloaded file reads the HTML in it. */}
        <Markdown
          variant="collection"
          headingsBelow={1}
          parse={parseOrganizerText}
        >
          {text}
        </Markdown>
      </TextPictures>
    </section>
  )
}
