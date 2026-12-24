import { useState } from "react"

import type { Challenge, NameConflict } from "@/api"
import { NameConflictItem } from "@/components/name-conflict-item"
import { TitledSection } from "@/components/titled-section"
import { UntrustedText } from "@/components/untrusted-text"
import { conflictsHeadingId, linkedMessageId } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  conflicts: NameConflict[]
  /** Those of the board, which describe both sides of a conflict. */
  challenges: Challenge[]
  onLinked: () => Promise<void>
}

/** Lists the challenges of the team that a sync could not link to one on CTFd. */
export function NameConflicts({ conflicts, challenges, onLinked }: Props) {
  const text = useText().ctfd.nameConflicts
  const [linkedName, setLinkedName] = useState<string>()
  if (conflicts.length === 0 && !linkedName) return null

  async function showLinked(name: string) {
    setLinkedName(name)
    await onLinked()
  }

  return (
    <TitledSection title={text.title} headingId={conflictsHeadingId}>
      <div className="flex flex-col gap-4 pt-4">
        {linkedName && (
          <p
            id={linkedMessageId}
            tabIndex={-1}
            className="wrap-anywhere outline-none"
          >
            <UntrustedText>{text.linked(linkedName)}</UntrustedText>
          </p>
        )}
        {conflicts.length > 0 && (
          <>
            <p className="text-pretty text-muted-foreground">{text.reason}</p>
            <ul className="divide-y border-y">
              {conflicts.map((conflict) => (
                <NameConflictItem
                  key={conflict.challenge}
                  conflict={conflict}
                  challenges={challenges}
                  onLinked={showLinked}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </TitledSection>
  )
}
