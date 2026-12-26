import { FileTextIcon } from "lucide-react"

import type { ListedCompetition } from "@/api"
import { competitionPath } from "@/competition-path"
import { solvedCount } from "@/competition-progress"
import { CompetitionDays } from "@/components/competition-days"
import { NameLink } from "@/components/name-link"
import { UntrustedText } from "@/components/untrusted-text"
import { itemId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

export function EndedCompetition({
  competition,
}: {
  competition: ListedCompetition
}) {
  const text = useText()
  const { total, writeups_incomplete } = competition
  const counted = solvedCount(competition)
  return (
    <li
      id={itemId("competition", competition.id)}
      tabIndex={-1}
      // The link of the name covers the row.
      className="relative py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <div className="flex min-w-0 flex-wrap gap-x-4 sm:grid sm:grid-cols-[minmax(0,1fr)_11rem_7rem_12rem]">
        <p className="wrap-anywhere w-full font-medium">
          <NameLink
            to={competitionPath(competition)}
            className="after:absolute after:inset-0"
          >
            <UntrustedText>{competition.name}</UntrustedText>
          </NameLink>
        </p>
        <p className="text-muted-foreground tabular-nums">
          <CompetitionDays {...competition} />
        </p>
        {total > 0 && (
          <p className="text-muted-foreground tabular-nums sm:text-right">
            {text.solvedOf(counted.solved, counted.total)}
          </p>
        )}
        {writeups_incomplete > 0 && (
          <p className="flex items-center gap-1.5 text-muted-foreground tabular-nums sm:col-start-4 sm:justify-end">
            <FileTextIcon aria-hidden="true" className="size-3.5 shrink-0" />
            {text.writeupsIncomplete(writeups_incomplete)}
          </p>
        )}
      </div>
    </li>
  )
}
