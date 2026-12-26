import { CollectedWriteups } from "@/components/collected-writeups"
import { RefreshFailure } from "@/components/refresh-failure"
import { UnwrittenSolvesLink } from "@/components/unwritten-solves-link"
import { WhenLoaded } from "@/components/when-loaded"
import { useCompetition } from "@/hooks/use-competition"
import { useViewer } from "@/hooks/use-viewer"
import { useWriteupDocument } from "@/hooks/use-writeup-document"
import { useText } from "@/i18n/language"

export function WriteupPreview() {
  const text = useText().writeup
  const { competition, board } = useCompetition()
  const { id: viewerId } = useViewer()
  const { loaded, refreshFailure, refresh, retry } = useWriteupDocument(
    competition.id,
    competition.team
  )
  return (
    <div className="flex w-full max-w-3xl flex-col gap-4">
      <UnwrittenSolvesLink challenges={board.challenges} viewerId={viewerId} />
      {refreshFailure && (
        <RefreshFailure failure={refreshFailure} onRetry={refresh} />
      )}
      <WhenLoaded loaded={loaded} onRetry={retry}>
        {(collected) =>
          collected.sections.length > 0 ? (
            <CollectedWriteups collected={collected} />
          ) : (
            <p className="text-muted-foreground">{text.noneCollected}</p>
          )
        }
      </WhenLoaded>
    </div>
  )
}
