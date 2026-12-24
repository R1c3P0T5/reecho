import { useEffect, useRef } from "react"
import { Navigate, useNavigate } from "react-router"

import {
  type BoardCompetition,
  type CTFdSourceInput,
  getCTFdOverview,
  isGone,
  setCTFdSource,
} from "@/api"
import { changesBoard } from "@/board-events"
import { competitionCTFdPath } from "@/competition-path"
import { PageContent } from "@/components/page-content"
import { PageNotFound } from "@/components/page-not-found"
import { ReplaceCTFd } from "@/components/replace-ctfd"
import { WhenLoaded } from "@/components/when-loaded"
import type { BoardControl } from "@/hooks/use-board"
import { useLateFailure } from "@/hooks/use-late-failure"
import { useLoaded } from "@/hooks/use-loaded"
import { useMatchingTeamEvents, useTeamEvents } from "@/hooks/use-team-events"
import { useViewer } from "@/hooks/use-viewer"

const sourceEvents = ["ctfd_source_changed"] as const

type Props = { competition: BoardCompetition; board: BoardControl }

/** Lets a captain connect a competition to its CTFd or replace the connection. */
export function EditCTFd({ competition, board }: Props) {
  const navigate = useNavigate()
  const { isCaptain } = useViewer()
  const { loaded, refresh, retry } = useLoaded(getCTFdOverview, competition.id)
  useTeamEvents(competition.team, sourceEvents, refresh)
  useMatchingTeamEvents(
    competition.team,
    (event) => changesBoard(event, competition.id),
    board.refresh,
    board.hasSeen
  )
  const pagePath = competitionCTFdPath(competition.id)

  const isOpen = useRef(false)
  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  const showConnection = () => navigate(pagePath, { replace: true })

  const takeOverLate = useLateFailure()

  async function save(input: CTFdSourceInput) {
    try {
      await setCTFdSource(competition.id, input)
    } catch (error) {
      takeOverLate(competition, error)
      throw error
    }
    // The user may have gone elsewhere meanwhile.
    if (isOpen.current) showConnection()
  }

  if (!isCaptain) return <Navigate to={pagePath} replace />
  if (loaded.state === "failed" && isGone(loaded.failure)) {
    return <PageNotFound />
  }
  return (
    <PageContent>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {({ source, server_key_missing }) =>
          server_key_missing ? (
            <Navigate to={pagePath} replace />
          ) : (
            <ReplaceCTFd
              competitionId={competition.id}
              current={source}
              onChangedElsewhere={refresh}
              onSubmit={save}
              onCancel={showConnection}
            />
          )
        }
      </WhenLoaded>
    </PageContent>
  )
}
