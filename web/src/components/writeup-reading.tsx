import type { Writeup } from "@/api"
import { Byline } from "@/components/byline"
import { CopyMarkdown } from "@/components/copy-markdown"
import { Markdown } from "@/components/markdown"
import { useText } from "@/i18n/language"

/** The current text of a writeup, to read. */
export function WriteupReading({ writeup }: { writeup: Writeup }) {
  const text = useText().writeup
  const { actor, at, version } = writeup
  if (!actor || !at) {
    return <p className="text-muted-foreground">{text.none}</p>
  }
  return (
    <article className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-2">
        <Byline actor={actor} at={at}>
          <span>{text.version(version)}</span>
        </Byline>
        <CopyMarkdown markdown={writeup.text} />
      </div>
      <Markdown variant="document" headingsBelow={1}>
        {writeup.text}
      </Markdown>
    </article>
  )
}
