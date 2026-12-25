import { useEffect, useRef } from "react"
import { Navigate, useNavigate } from "react-router"

import {
  type CTFdSourceInput,
  getCTFdOverview,
  isGone,
  setCTFdSource,
} from "@/api"
import { competitionPath } from "@/competition-path"
import { PageContent } from "@/components/page-content"
import { PageNotFound } from "@/components/page-not-found"
import { ReplaceCTFd } from "@/components/replace-ctfd"
import { WhenLoaded } from "@/components/when-loaded"
import { useCompetition } from "@/hooks/use-competition"
import { useLateFailure } from "@/hooks/use-late-failure"
import { useLoaded } from "@/hooks/use-loaded"
import { useTeamEvents } from "@/hooks/use-team-events"
import { useViewer } from "@/hooks/use-viewer"

const sourceEvents = ["platform_connection_changed"] as const

/** Lets a captain connect a competition to its CTFd or replace the connection. */
export function EditCTFd() {
  const { competition } = useCompetition()
  const navigate = useNavigate()
  const { isCaptain } = useViewer()
  const { loaded, refresh, retry } = useLoaded(getCTFdOverview, competition.id)
  useTeamEvents(competition.team, sourceEvents, refresh)
  const pagePath = competitionPath(competition, "connection")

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
    if (isOpen.current) await showConnection()
  }

  if (!isCaptain) return <Navigate to={pagePath} replace />
  if (loaded.state === "failed" && isGone(loaded.failure)) {
    return <PageNotFound />
  }
  return (
    <PageContent>
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {({ connection: source, server_key_missing }) =>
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
