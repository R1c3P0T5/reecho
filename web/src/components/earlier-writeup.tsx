import { useCallback } from "react"
import { useLocation } from "react-router"

import { type FullChallenge, getWriteup } from "@/api"
import { ButtonLink } from "@/components/button-link"
import { Byline } from "@/components/byline"
import { Markdown } from "@/components/markdown"
import { RestoreWriteup } from "@/components/restore-writeup"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"
import { useText } from "@/i18n/language"

const focus = (banner: HTMLDivElement | null) => banner?.focus()

type Props = {
  challenge: FullChallenge
  version: number
  /** The number of the current version. */
  latest: number
  /** Saves the text as a new version. */
  onRestore: (text: string) => Promise<void>
  onRestored: () => void
  /** Another has saved since the page asked. */
  onStale: () => void
}

/** A version that a later one replaced, to read and to restore. */
export function EarlierWriteup({
  challenge,
  version,
  latest,
  onRestore,
  onRestored,
  onStale,
}: Props) {
  const text = useText()
  // Loading a page leaves the focus alone, and its history entry has this key.
  const { key, state } = useLocation()
  const isLoaded = key === "default"
  const load = useCallback(
    (version: number) => getWriteup(challenge.id, version),
    [challenge.id]
  )
  const { loaded, retry } = useLoaded(load, version)
  return (
    <section
      aria-label={text.writeup.versionOf(version, latest)}
      className="flex min-w-0 flex-col gap-4"
    >
      {/* Takes the focus on every choice, which also brings it into view below a long list. */}
      <div
        key={version}
        ref={isLoaded ? undefined : focus}
        tabIndex={-1}
        className="flex scroll-mt-16 flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <p className="font-medium">{text.writeup.versionOf(version, latest)}</p>
        <ButtonLink to={{ search: "" }} state={state}>
          {text.writeup.current}
        </ButtonLink>
      </div>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(earlier) => (
          <article className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
              {earlier.actor && earlier.at && (
                <Byline actor={earlier.actor} at={earlier.at} />
              )}
              <RestoreWriteup
                key={version}
                challenge={challenge}
                onRestore={() => onRestore(earlier.text)}
                onRestored={onRestored}
                onStale={onStale}
              />
            </div>
            <Markdown variant="document" headingsBelow={1}>
              {earlier.text}
            </Markdown>
          </article>
        )}
      </WhenLoaded>
    </section>
  )
}
