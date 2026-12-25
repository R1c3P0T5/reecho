import type { FullChallenge } from "@/api"
import { ButtonLink } from "@/components/button-link"
import { Byline } from "@/components/byline"
import { TitledSection } from "@/components/titled-section"
import { useText } from "@/i18n/language"
import { writeupPath } from "@/writeup-path"

/** Tells whether the challenge has a writeup, and leads to its page. */
export function WriteupSection({ challenge }: { challenge: FullChallenge }) {
  const text = useText().writeup
  const { writeup } = challenge
  return (
    <TitledSection
      title={text.title}
      action={
        <ButtonLink
          to={writeupPath(challenge.id)}
          state={writeup ? undefined : { isWriting: true }}
          size="sm"
        >
          {writeup ? text.read : text.write}
        </ButtonLink>
      }
    >
      {writeup ? (
        <div className="pt-2">
          <Byline actor={writeup.actor} at={writeup.at}>
            <span>{text.version(writeup.version)}</span>
          </Byline>
        </div>
      ) : (
        <p className="pt-2 text-muted-foreground">{text.none}</p>
      )}
    </TitledSection>
  )
}
