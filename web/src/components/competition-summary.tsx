import { type BoardCompetition, type Challenge, challengeStates } from "@/api"
import { StateLabel } from "@/components/state-label"
import { useCompetitionClock } from "@/hooks/use-competition-clock"
import { useLanguage, useText } from "@/i18n/language"
import { countInState, pointsOf } from "@/points"

type Props = { competition: BoardCompetition; challenges: Challenge[] }

/** How the competition stands, in one line. */
export function CompetitionSummary({ competition, challenges }: Props) {
  const text = useText()
  const { language } = useLanguage()
  const clock = useCompetitionClock(competition)
  const countedChallenges = challenges.filter(({ state }) => state !== "closed")
  const solved = countedChallenges.filter(({ state }) => state === "solved")
  const points = pointsOf(countedChallenges)
  const partOf = (part: number, whole: number) =>
    text.dashboard.part(
      part.toLocaleString(language),
      whole.toLocaleString(language)
    )

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 tabular-nums leading-6">
      <p className="font-medium">{clock}</p>
      {challenges.length > 0 && (
        <dl className="contents">
          {points > 0 && (
            <div className="flex gap-2">
              <dt className="text-muted-foreground">{text.dashboard.points}</dt>
              <dd className="font-medium">
                {partOf(pointsOf(solved), points)}
              </dd>
            </div>
          )}
          {challengeStates.map((state) => (
            <div key={state} className="flex gap-2">
              <dt>
                <StateLabel state={state} />
              </dt>
              <dd className="font-medium">
                {state === "solved"
                  ? partOf(solved.length, countedChallenges.length)
                  : countInState(challenges, state)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
