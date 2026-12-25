import { cn } from "cn"
import { Link } from "react-router"

import type { FullChallenge } from "@/api"
import { Byline } from "@/components/byline"
import { TitledSection } from "@/components/titled-section"
import { buttonVariants } from "@/components/ui/button"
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
        <Link
          to={writeupPath(challenge.id)}
          state={writeup ? undefined : { isWriting: true }}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "border-input max-md:min-h-10"
          )}
        >
          {writeup ? text.read : text.write}
        </Link>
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
