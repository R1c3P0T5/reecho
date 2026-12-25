import { useId } from "react"

import type { FullChallenge } from "@/api"
import { OrganizerText } from "@/components/organizer-text"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

export function ChallengeHints({ challenge }: { challenge: FullChallenge }) {
  const text = useText().challengeHints
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="font-semibold">
        {text.title}
      </h2>
      <ul className="divide-y border-y">
        {challenge.hints.map(({ id, title, cost, content }, index) => (
          <li key={id} className="flex flex-col gap-1 py-2">
            <div className="wrap-anywhere flex flex-wrap items-baseline gap-x-4">
              <h3 className="font-medium">
                <UntrustedText>
                  {title || text.numbered(index + 1)}
                </UntrustedText>
              </h3>
              {cost > 0 && (
                <span className="text-muted-foreground tabular-nums">
                  {text.cost(cost)}
                </span>
              )}
            </div>
            {content === null ? (
              <p className="text-muted-foreground">{text.notUnlocked}</p>
            ) : (
              <OrganizerText
                challenge={challenge}
                name={text.numbered(index + 1)}
                headingsBelow={3}
              >
                {content}
              </OrganizerText>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
