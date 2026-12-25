import { useId } from "react"

import type { ChallengeFile } from "@/api"
import { FileName } from "@/components/file-name"
import { ShowAll } from "@/components/show-all"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const mostShown = 5
const byName = new Intl.Collator(undefined, { numeric: true })

/** Names the files that CTFd lists, which Reecho does not download. */
export function CTFdFiles({ files }: { files: ChallengeFile[] }) {
  const text = useText().attachments
  const headingId = useId()
  // CTFd can list a file twice.
  const distinct = [...new Map(files.map((file) => [file.path, file])).values()]
  const { shown, toggle } = useShortened(
    distinct.sort((a, b) => byName.compare(a.name, b.name)),
    mostShown
  )
  return (
    <section aria-labelledby={headingId} className="mt-2 flex flex-col gap-2">
      <h3 id={headingId} className="font-semibold">
        {text.ctfdTitle}
      </h3>
      <p className="text-muted-foreground">{text.ctfdNames}</p>
      <ul className="wrap-anywhere divide-y border-y">
        {shown.map(({ name, path }) => (
          <li key={path} className="py-2">
            <FileName>{name}</FileName>
          </li>
        ))}
      </ul>
      {toggle && <ShowAll {...toggle} />}
    </section>
  )
}
