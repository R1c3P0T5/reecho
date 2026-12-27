import type { Ref } from "react"

import { CollectedWriteups } from "@/components/collected-writeups"
import { IncompleteSolvesLink } from "@/components/incomplete-solves-link"
import { RefreshFailure } from "@/components/refresh-failure"
import { WhenLoaded } from "@/components/when-loaded"
import { WriteupContents } from "@/components/writeup-contents"
import { useCompetition } from "@/hooks/use-competition"
import { useWriteupDocument } from "@/hooks/use-writeup-document"
import { useText } from "@/i18n/language"

export function WriteupPreview({
  documentRef,
}: {
  /** The collected writeups while they are shown. */
  documentRef: Ref<HTMLElement>
}) {
  const text = useText().writeup
  const { competition, board } = useCompetition()
  const { loaded, refreshFailure, refresh, retry } = useWriteupDocument(
    competition.id,
    competition.team
  )
  return (
    <div className="page-split">
      <div className="order-2 flex w-full min-w-0 max-w-3xl flex-col gap-4 xl:order-1">
        {refreshFailure && (
          <RefreshFailure failure={refreshFailure} onRetry={refresh} />
        )}
        <WhenLoaded loaded={loaded} onRetry={retry}>
          {(collected) =>
            collected.sections.length > 0 ? (
              <CollectedWriteups ref={documentRef} collected={collected} />
            ) : (
              <p className="text-muted-foreground">{text.noneCollected}</p>
            )
          }
        </WhenLoaded>
      </div>
      <aside className="order-1 flex min-w-0 flex-col gap-4 empty:hidden xl:sticky xl:top-4 xl:order-2 xl:-mx-1 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto xl:px-1 xl:pb-1">
        <IncompleteSolvesLink challenges={board.challenges} />
        {loaded.state === "loaded" && loaded.value.sections.length > 0 && (
          <WriteupContents
            sections={loaded.value.sections}
            challenges={board.challenges}
          />
        )}
      </aside>
    </div>
  )
}
