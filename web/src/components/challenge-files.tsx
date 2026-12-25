import { useId } from "react"

import type { ChallengeFile } from "@/api"
import { ShowAll } from "@/components/show-all"
import { UntrustedText } from "@/components/untrusted-text"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const mostShown = 5
const byName = new Intl.Collator(undefined, { numeric: true })

/** Names the files, which only CTFd hands out. */
export function ChallengeFiles({ files }: { files: ChallengeFile[] }) {
  const text = useText().challengeFiles
  const headingId = useId()
  // CTFd can list a file twice.
  const distinct = [...new Map(files.map((file) => [file.path, file])).values()]
  const { shown, toggle } = useShortened(
    distinct.sort((a, b) => byName.compare(a.name, b.name)),
    mostShown
  )
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="font-semibold">
        {text.title}
      </h2>
      <p className="text-muted-foreground">{text.onCTFd}</p>
      <ul className="wrap-anywhere divide-y border-y">
        {shown.map(({ name, path }) => (
          <li key={path} className="py-2 font-mono">
            <UntrustedText>{name}</UntrustedText>
          </li>
        ))}
      </ul>
      {toggle && <ShowAll {...toggle} />}
    </section>
  )
}
