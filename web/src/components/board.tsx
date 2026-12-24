import type { Challenge } from "@/api"
import { BoardColumns } from "@/components/board-columns"
import { PageHeading } from "@/components/page-heading"
import { useText } from "@/i18n/language"

export function Board({ challenges }: { challenges: Challenge[] }) {
  const text = useText()
  return (
    <div className="flex h-[calc(100dvh-3rem)] flex-col gap-2 px-4 pt-4 md:h-dvh">
      <PageHeading>{text.board}</PageHeading>
      <div className="flex min-h-0 flex-1 flex-col max-md:gap-2">
        {challenges.length > 0 ? (
          <BoardColumns challenges={challenges} />
        ) : (
          <p className="text-muted-foreground">{text.noChallenges}</p>
        )}
      </div>
    </div>
  )
}
