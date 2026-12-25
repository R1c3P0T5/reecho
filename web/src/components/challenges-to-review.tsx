import { actorName } from "@/actors"
import type { BoardChallenge } from "@/api"
import { ChallengeLink } from "@/components/challenge-link"
import { DashboardSection } from "@/components/dashboard-section"
import { ShowAll } from "@/components/show-all"
import { StateLabel } from "@/components/state-label"
import { TimeSince } from "@/components/time-since"
import { challengesToReview, flagsHeadingId, hasFlagToCheck } from "@/flags"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"
import { visibleText } from "@/visible-text"

/** The challenges with a flag to submit or another result to check. */
export function ChallengesToReview({
  challenges,
}: {
  challenges: BoardChallenge[]
}) {
  const text = useText()
  const waiting = challengesToReview(challenges)
  const { shown, toggle } = useShortened(waiting, 4)

  return (
    <DashboardSection
      title={text.states.review}
      detail={waiting.length > 0 && waiting.length}
    >
      {waiting.length > 0 ? (
        <ul className="divide-y border-y">
          {shown.map(({ challenge, since }) => (
            <li key={challenge.id} className="flex items-center gap-4 py-2">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <ChallengeLink
                  challenge={challenge}
                  section={
                    hasFlagToCheck(challenge) ? flagsHeadingId : undefined
                  }
                  className="self-start"
                />
                <p className="flex flex-wrap gap-x-3 supporting-text text-muted-foreground tabular-nums">
                  {challenge.state !== "review" && (
                    <StateLabel state={challenge.state} />
                  )}
                  <span className="wrap-anywhere min-w-0">
                    {challenge.points !== null &&
                      text.pointCount(challenge.points) + text.listSeparator}
                    <FlagSummary flags={challenge.flags} />
                  </span>
                </p>
              </div>
              <span className="shrink-0 supporting-text">
                <TimeSince time={since} phrase={text.dashboard.ago} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-y py-2 text-muted-foreground">
          {text.dashboard.noChallengesToReview}
        </p>
      )}
      {toggle && <ShowAll {...toggle} />}
    </DashboardSection>
  )
}

function FlagSummary({ flags }: Pick<BoardChallenge, "flags">) {
  const text = useText().dashboard
  const { unsubmitted, oldest_unsubmitted: oldest } = flags
  if (!oldest) return text.noUnsubmittedFlag
  return text.flagsFrom(unsubmitted, visibleText(actorName(oldest.actor)))
}
