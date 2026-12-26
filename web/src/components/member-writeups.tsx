import type { MemberCompetition, WriteupProgressState } from "@/api"
import { NameLink } from "@/components/name-link"
import { ShowAll } from "@/components/show-all"
import { TitledSection } from "@/components/titled-section"
import { UntrustedText } from "@/components/untrusted-text"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"
import { writeupPath } from "@/writeup-path"

const shownAtFirst = 8

/** Those to be written come first. */
const order: WriteupProgressState[] = ["not_written", "in_progress", "complete"]

export function MemberWriteups({
  competitions,
}: {
  competitions: MemberCompetition[]
}) {
  const text = useText()
  const groups = text.writeup.list.groups
  const labels: Record<WriteupProgressState, string> = {
    not_written: groups.missing,
    in_progress: groups.writing,
    complete: groups.complete,
  }
  const writeups = competitions
    .flatMap(({ name, writeups }) =>
      writeups.map((writeup) => ({ ...writeup, competition: name }))
    )
    .sort((one, other) => order.indexOf(one.state) - order.indexOf(other.state))
  const { shown, toggle } = useShortened(writeups, shownAtFirst)
  return (
    <TitledSection
      title={text.writeup.list.title}
      count={writeups.length || undefined}
    >
      {writeups.length === 0 ? (
        <p className="py-2 text-muted-foreground">{text.noCards}</p>
      ) : (
        <ul className="divide-y border-b">
          {shown.map(({ challenge, name, state, competition }) => (
            // The link of the name covers the row.
            <li key={challenge} className="relative py-2 hover:bg-muted">
              <p className="wrap-anywhere font-medium">
                <NameLink
                  to={writeupPath(challenge)}
                  className="after:absolute after:inset-0"
                >
                  <UntrustedText>{name}</UntrustedText>
                </NameLink>
              </p>
              <p className="flex justify-between gap-3 text-muted-foreground">
                <span className="wrap-anywhere min-w-0">
                  <UntrustedText>{competition}</UntrustedText>
                </span>
                <span className="whitespace-nowrap">{labels[state]}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
      {toggle && (
        <ShowAll
          {...toggle}
          label={text.moreChallenges(writeups.length - shownAtFirst)}
        />
      )}
    </TitledSection>
  )
}
