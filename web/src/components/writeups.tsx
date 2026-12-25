import { Link } from "react-router"

import { competitionPath } from "@/competition-path"
import { DownloadWriteups } from "@/components/download-writeups"
import { FilterToggle } from "@/components/filter-toggle"
import { PageContent } from "@/components/page-content"
import { PageHeading } from "@/components/page-heading"
import { RefreshFailure } from "@/components/refresh-failure"
import { WriteupRow } from "@/components/writeup-row"
import { useCompetition } from "@/hooks/use-competition"
import { useViewer } from "@/hooks/use-viewer"
import { useWriteupFilter } from "@/hooks/use-writeup-filter"
import { useText } from "@/i18n/language"
import {
  byRemainingWork,
  matchesWriteupFilter,
  writeupFilters,
} from "@/writeup-status"

/** The writeups of a competition, with what is left to do first. */
export function Writeups() {
  const text = useText()
  const { competition, board } = useCompetition()
  const { challenges, refresh, refreshFailure } = board
  const { id: viewerId } = useViewer()
  const [filter, changeFilter] = useWriteupFilter()
  const matching = byRemainingWork(challenges).filter(
    (challenge) => !filter || matchesWriteupFilter(challenge, filter, viewerId)
  )

  return (
    <PageContent>
      <div className="flex flex-col gap-4">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <PageHeading>{text.writeup.list.title}</PageHeading>
          {challenges.some(({ writeup }) => writeup) && (
            <DownloadWriteups competitionId={competition.id} />
          )}
        </div>
        {refreshFailure && (
          <RefreshFailure failure={refreshFailure} onRetry={refresh} />
        )}
        {challenges.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {writeupFilters.map((show) => (
              <FilterToggle
                key={show}
                label={text.writeup.list.filters[show]}
                count={
                  challenges.filter((each) =>
                    matchesWriteupFilter(each, show, viewerId)
                  ).length
                }
                active={filter === show}
                onChange={(active) => changeFilter(active ? show : undefined)}
              />
            ))}
          </div>
        )}
        {matching.length > 0 ? (
          <ul
            aria-label={text.writeup.list.title}
            className="@container divide-y border-y"
          >
            {matching.map((challenge) => (
              <WriteupRow
                key={challenge.id}
                challenge={challenge}
                onNameAuthor={(userId) =>
                  board.nameWriteupAuthor(challenge.id, userId)
                }
                onResetAuthor={() => board.resetWriteupAuthor(challenge.id)}
              />
            ))}
          </ul>
        ) : challenges.length > 0 ? (
          <p role="status" className="text-muted-foreground">
            {text.noMatchingChallenges}
          </p>
        ) : (
          <p className="text-muted-foreground">
            {text.noChallenges}{" "}
            <Link
              to={competitionPath(competition)}
              className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {text.dashboard.addOnBoard}
            </Link>
          </p>
        )}
      </div>
    </PageContent>
  )
}
