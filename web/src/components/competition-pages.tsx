import { useParams } from "react-router"

import { getBoard, isGone, type User } from "@/api"
import { Board } from "@/components/board"
import { CompetitionNavigation } from "@/components/competition-navigation"
import { Frame } from "@/components/frame"
import { MembersLoader } from "@/components/members-loader"
import { PageContent } from "@/components/page-content"
import { PageNotFound } from "@/components/page-not-found"
import { WhenLoaded } from "@/components/when-loaded"
import { useLoaded } from "@/hooks/use-loaded"

type Props = { user: User; onLeave: () => void }

export function CompetitionPages({ user, onLeave }: Props) {
  const { competition: id = "" } = useParams()
  const { loaded, retry } = useLoaded(getBoard, id)
  const competition =
    loaded.state === "loaded" ? loaded.value.competition : undefined
  const isMissing = loaded.state === "failed" && isGone(loaded.failure)

  return (
    <Frame
      user={user}
      onLeave={onLeave}
      navigation={<CompetitionNavigation competition={competition} />}
    >
      {isMissing ? (
        <PageContent>
          <PageNotFound />
        </PageContent>
      ) : (
        <WhenLoaded
          loaded={loaded}
          onRetry={retry}
          className="not-has-[h1]:p-4"
        >
          {({ competition, challenges }) => (
            <MembersLoader teamId={competition.team}>
              <Board key={competition.id} challenges={challenges} />
            </MembersLoader>
          )}
        </WhenLoaded>
      )}
    </Frame>
  )
}
