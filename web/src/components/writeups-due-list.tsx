import type { WriteupDue } from "@/api"
import { NameLink } from "@/components/name-link"
import { ShowAll } from "@/components/show-all"
import { UntrustedText } from "@/components/untrusted-text"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"
import { writeupPath } from "@/writeup-path"

const shownAtFirst = 4

type Props = {
  due: WriteupDue[]
  teamOf: (due: WriteupDue) => string | undefined
}

export function WriteupsDueList({ due, teamOf }: Props) {
  const text = useText()
  const { shown, toggle } = useShortened(due, shownAtFirst)
  return (
    <>
      <ul className="divide-y border-b">
        {shown.map((each) => {
          const { challenge, competition } = each
          const team = teamOf(each)
          return (
            // The link of the name covers the row.
            <li key={challenge.id} className="relative py-2 hover:bg-muted">
              <p className="wrap-anywhere font-medium">
                <NameLink
                  to={writeupPath(challenge.id)}
                  className="after:absolute after:inset-0"
                >
                  <UntrustedText>{challenge.name}</UntrustedText>
                </NameLink>
              </p>
              <p className="wrap-anywhere flex flex-wrap gap-x-3 text-muted-foreground">
                <span>
                  <UntrustedText>{competition.name}</UntrustedText>
                </span>
                {team && (
                  <span>
                    <UntrustedText>{team}</UntrustedText>
                  </span>
                )}
                {challenge.points !== null && (
                  <span className="tabular-nums">
                    {text.pointCount(challenge.points)}
                  </span>
                )}
              </p>
            </li>
          )
        })}
      </ul>
      {toggle && (
        <ShowAll
          {...toggle}
          label={text.moreChallenges(due.length - shownAtFirst)}
        />
      )}
    </>
  )
}
