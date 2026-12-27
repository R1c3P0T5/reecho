import { cn } from "cn"
import { useState } from "react"
import { Link, useLocation } from "react-router"

import { Byline } from "@/components/byline"
import { FailureMessage } from "@/components/failure-message"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { WhenLoaded } from "@/components/when-loaded"
import { useWriteupVersions } from "@/hooks/use-writeup-versions"
import { useText } from "@/i18n/language"

// On the item: Link gives its own element a new ref callback on every render.
const focus = (item: HTMLLIElement | null) => item?.querySelector("a")?.focus()

type Props = {
  challengeId: string
  /** The number of the current version. */
  latest: number
  /** The number of the version on the page. */
  shownVersion: number
}

export function WriteupVersions({ challengeId, latest, shownVersion }: Props) {
  const text = useText()
  const { state } = useLocation()
  const { loaded, retry, loadOlder, pending, failure } = useWriteupVersions(
    challengeId,
    latest
  )
  /** The version to go on reading from, because the button moves away. */
  const [firstOlder, setFirstOlder] = useState<number>()

  return (
    <TitledSection title={text.writeup.versions}>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {({ versions, more }) => (
          <>
            <ol className="flex flex-col gap-1 pt-2">
              {versions.map(({ version, actor, at }) => (
                <li
                  key={version}
                  ref={version === firstOlder ? focus : undefined}
                >
                  <Link
                    to={{
                      search: version === latest ? "" : `version=${version}`,
                    }}
                    state={state}
                    aria-current={version === shownVersion ? "page" : undefined}
                    className={cn(
                      "flex flex-col rounded-md px-2 py-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                      version === shownVersion && "bg-muted"
                    )}
                  >
                    <span
                      className={cn(
                        version === shownVersion && "font-semibold"
                      )}
                    >
                      {text.writeup.version(version)}
                    </span>
                    <Byline actor={actor} at={at} isInLink />
                  </Link>
                </li>
              ))}
            </ol>
            {failure && <FailureMessage failure={failure} />}
            {more && (
              <Button
                variant="ghost"
                aria-disabled={pending}
                onClick={async () => setFirstOlder(await loadOlder())}
              >
                {text.showOlder}
              </Button>
            )}
          </>
        )}
      </WhenLoaded>
    </TitledSection>
  )
}
