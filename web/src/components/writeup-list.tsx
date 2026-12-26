import { Link } from "react-router"

import { competitionPath } from "@/competition-path"
import { SegmentedChoice } from "@/components/segmented-choice"
import { SolvedWriteupRow } from "@/components/solved-writeup-row"
import { UnsolvedWriteupRow } from "@/components/unsolved-writeup-row"
import { WriteupColumns } from "@/components/writeup-columns"
import { WriteupGroupSection } from "@/components/writeup-group-section"
import { WriteupProgress } from "@/components/writeup-progress"
import { useAskedGroup } from "@/hooks/use-asked-group"
import { useCompetition } from "@/hooks/use-competition"
import { useRowFocus } from "@/hooks/use-row-focus"
import { useViewer } from "@/hooks/use-viewer"
import { useWriteupFilter } from "@/hooks/use-writeup-filter"
import { useText } from "@/i18n/language"
import {
  matchesWriteupFilter,
  writeupFilters,
  writeupGroupOf,
  writeupGroups,
} from "@/writeup-status"

/** The challenges of a competition by what is left to do for their writeups. */
export function WriteupList() {
  const text = useText()
  const list = text.writeup.list
  const { competition, board } = useCompetition()
  const { challenges } = board
  const { id: viewerId } = useViewer()
  const [filter, changeFilter] = useWriteupFilter()
  const rowFocus = useRowFocus()
  const askedGroup = useAskedGroup()

  if (challenges.length === 0) {
    return (
      <p className="text-muted-foreground">
        {text.noChallenges}{" "}
        <Link
          to={competitionPath(competition)}
          className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {text.dashboard.addOnBoard}
        </Link>
      </p>
    )
  }
  const matching = challenges.filter((each) =>
    matchesWriteupFilter(each, filter, viewerId)
  )
  const unsolved = challenges.filter(({ state }) => state !== "solved").length
  return (
    <div
      className="@container flex w-full max-w-table flex-col gap-4"
      {...rowFocus}
    >
      <WriteupProgress challenges={challenges} />
      <SegmentedChoice
        label={list.filter}
        value={filter}
        choices={writeupFilters}
        labelOf={(choice) => list.filters[choice]}
        countOf={(choice) =>
          challenges.filter((each) =>
            matchesWriteupFilter(each, choice, viewerId)
          ).length
        }
        onChange={changeFilter}
      />
      {matching.length > 0 ? (
        <div className="flex flex-col gap-6">
          <WriteupColumns />
          {writeupGroups.map((group) => {
            const rows = matching.filter(
              (each) => writeupGroupOf(each) === group
            )
            if (rows.length === 0) return null
            const Row =
              group === "unsolved" ? UnsolvedWriteupRow : SolvedWriteupRow
            return (
              <WriteupGroupSection
                key={group}
                title={list.groups[group]}
                count={rows.length}
                isAsked={askedGroup === group}
              >
                {rows.map((challenge) => (
                  <Row key={challenge.id} challenge={challenge} />
                ))}
              </WriteupGroupSection>
            )
          })}
        </div>
      ) : (
        <p role="status" className="text-muted-foreground">
          {filter === "left_to_me" ? list.nothingLeftToMe : list.nothingSolved}
        </p>
      )}
      {filter === "solved" && unsolved > 0 && (
        <Link
          to={{ search: "show=all" }}
          replace
          className="supporting-text flex min-h-10 items-center self-start rounded-sm text-muted-foreground tabular-nums underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-8"
        >
          {list.unsolvedNotListed(unsolved)}
        </Link>
      )}
    </div>
  )
}
