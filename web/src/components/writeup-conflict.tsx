import type { Writeup, WriteupDetails } from "@/api"
import { Byline } from "@/components/byline"
import { CopyMarkdown } from "@/components/copy-markdown"
import { EditConflict } from "@/components/edit-conflict"
import { Markdown } from "@/components/markdown"
import type { Conflict } from "@/edits"
import { useText } from "@/i18n/language"

type Props = {
  conflict: Conflict<WriteupDetails>
  /** The version that another saved, which the next save replaces. */
  present: Writeup
}

/** Shows the version of another to read, above one's own text. */
export function WriteupConflict({ conflict, present }: Props) {
  const text = useText()
  const { actor, at } = present
  return (
    <EditConflict
      title={text.editConflict.writeup}
      conflict={conflict}
      labels={{ text: text.writeup.present }}
      showChange={() => (
        <>
          {actor && at && <Byline actor={actor} at={at} />}
          <div
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
            tabIndex={0}
            className="max-h-[40dvh] overflow-y-auto rounded-md border px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Markdown variant="document" headingsBelow={3}>
              {present.text}
            </Markdown>
          </div>
          <CopyMarkdown markdown={present.text} />
        </>
      )}
    />
  )
}
