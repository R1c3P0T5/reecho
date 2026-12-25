import { LockIcon, LockOpenIcon } from "lucide-react"
import { useId } from "react"

import type { FullChallenge } from "@/api"
import { HintContent } from "@/components/hint-content"
import { ShowAll } from "@/components/show-all"
import { UntrustedText } from "@/components/untrusted-text"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const mostShown = 5

/** The hints of a challenge on CTFd, where alone they are unlocked. */
export function ChallengeHints({ challenge }: { challenge: FullChallenge }) {
  const text = useText().challengeHints
  const headingId = useId()
  const { hints } = challenge
  const unlocked = hints.filter(({ content }) => content !== null).length
  const { shown, toggle } = useShortened(hints, mostShown)
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="font-semibold">
        {text.title}{" "}
        <span className="ml-1 font-normal text-muted-foreground tabular-nums">
          {text.summary(hints.length, unlocked)}
        </span>
      </h2>
      <ul className="divide-y border-y">
        {shown.map(({ id, title, cost, content }, index) => {
          const name = text.numbered(index + 1)
          const StateIcon = content === null ? LockIcon : LockOpenIcon
          return (
            <li key={id} className="flex flex-col gap-1 py-2">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h3 className="wrap-anywhere min-w-40 flex-1 font-medium">
                  <UntrustedText>{title || name}</UntrustedText>
                </h3>
                <p className="ml-auto flex items-baseline gap-3 supporting-text tabular-nums">
                  <span className="flex items-baseline gap-1">
                    <StateIcon
                      className="size-3.5 self-center"
                      aria-hidden="true"
                    />
                    {content === null ? text.locked : text.unlocked}
                  </span>
                  {content === null && (
                    <span className="text-muted-foreground">
                      {cost > 0 ? text.cost(cost) : text.free}
                    </span>
                  )}
                </p>
              </div>
              {content !== null && (
                <HintContent challenge={challenge} name={name}>
                  {content}
                </HintContent>
              )}
            </li>
          )
        })}
      </ul>
      {toggle && <ShowAll {...toggle} />}
      {challenge.managed_by === "platform" && unlocked < hints.length && (
        <p className="text-pretty supporting-text text-muted-foreground">
          {text.howToUnlock}
        </p>
      )}
    </section>
  )
}
