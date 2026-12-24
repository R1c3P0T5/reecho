import { useState } from "react"

import type { FullChallenge } from "@/api"
import { ChallengeEventItem } from "@/components/challenge-event-item"
import { FailureMessage } from "@/components/failure-message"
import { TitledSection } from "@/components/titled-section"
import { Button } from "@/components/ui/button"
import { WhenLoaded } from "@/components/when-loaded"
import { useChallengeEvents } from "@/hooks/use-challenge-events"
import { useText } from "@/i18n/language"

const shownAtFirst = 5

const focus = (item: HTMLLIElement | null) => item?.focus()

/** What happened to a challenge, the newest first. */
export function Activity({ challenge }: { challenge: FullChallenge }) {
  const text = useText()
  const { loaded, retry, loadOlder, pending, failure } =
    useChallengeEvents(challenge)
  const [showsAll, setShowsAll] = useState(false)
  /** The event to go on reading from, because the button moves away. */
  const [firstOlder, setFirstOlder] = useState<number>()

  return (
    <TitledSection title={text.activity}>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {({ events, more }) => (
          <>
            <ol className="pt-1">
              {(showsAll ? events : events.slice(0, shownAtFirst)).map(
                (event) => (
                  <ChallengeEventItem
                    key={event.seq}
                    ref={event.seq === firstOlder ? focus : undefined}
                    event={event}
                    claims={challenge.claims}
                  />
                )
              )}
            </ol>
            {failure && <FailureMessage failure={failure} />}
            {(more || (!showsAll && events.length > shownAtFirst)) && (
              <Button
                variant="ghost"
                className="-ml-2.5"
                aria-disabled={pending}
                onClick={async () => {
                  if (showsAll) return setFirstOlder((await loadOlder())?.seq)
                  setShowsAll(true)
                  setFirstOlder(events[shownAtFirst]?.seq)
                }}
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
