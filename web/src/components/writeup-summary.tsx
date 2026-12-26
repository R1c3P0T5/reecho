import { PencilIcon } from "lucide-react"
import { useId } from "react"

import type { FullChallenge } from "@/api"
import { ButtonLink } from "@/components/button-link"
import { Byline } from "@/components/byline"
import { useText } from "@/i18n/language"
import { writeupPath } from "@/writeup-path"

/** Tells whether the challenge has a writeup, and leads to its page. */
export function WriteupSummary({ challenge }: { challenge: FullChallenge }) {
  const text = useText().writeup
  const headingId = useId()
  const { writeup } = challenge
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="sr-only">
        {text.title}
      </h2>
      {writeup ? (
        <Byline actor={writeup.actor} at={writeup.at}>
          <span>{text.version(writeup.version)}</span>
          {writeup.completed && <span>{text.complete}</span>}
        </Byline>
      ) : (
        <p className="text-muted-foreground">{text.none}</p>
      )}
      <ButtonLink
        to={writeupPath(challenge.id)}
        state={writeup ? undefined : { isWriting: true }}
        size="sm"
        className="self-start"
      >
        {!writeup && <PencilIcon data-icon="inline-start" />}
        {writeup ? text.read : text.write}
      </ButtonLink>
    </section>
  )
}
