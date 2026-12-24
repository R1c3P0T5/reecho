import { BoardColumns } from "@/components/board-columns"
import { PageHeading } from "@/components/page-heading"
import type { BoardControl } from "@/hooks/use-board"
import { useText } from "@/i18n/language"

export function Board({ board }: { board: BoardControl }) {
  const text = useText()
  const { challenges, move } = board
  return (
    <div className="flex h-[calc(100dvh-3rem)] flex-col gap-2 px-4 pt-4 md:h-dvh">
      <PageHeading>{text.board}</PageHeading>
      <div className="flex min-h-0 flex-1 flex-col max-md:gap-2">
        <BoardColumns
          challenges={challenges}
          onMove={move}
          whenEmpty={
            <p className="text-muted-foreground">{text.noChallenges}</p>
          }
        />
      </div>
    </div>
  )
}
