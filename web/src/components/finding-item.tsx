import { cn } from "cn"
import { useRef, useState } from "react"
import { useLocation } from "react-router"

import type { Finding } from "@/api"
import { ClosedFindingTitle } from "@/components/closed-finding-title"
import { FindingContent } from "@/components/finding-content"
import { FindingTitle } from "@/components/finding-title"
import { findingElementId, findingOrHeading } from "@/findings"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useFocusAfterUnmount } from "@/hooks/use-focus-after-unmount"

type Props = { finding: Finding; findings: Finding[]; isSelected: boolean }

/** Once closed, it is one line until someone expands it, follows a link to it or comments on it. */
export function FindingItem({ finding, findings, isSelected }: Props) {
  const { number, status } = finding
  const isClosed = status === "closed"
  const { openCommentForms, edited, questions, menuFinding } =
    useFindingControl()
  const isInUse =
    menuFinding === number ||
    openCommentForms.includes(number) ||
    edited.has(number) ||
    questions.has(number)
  const { key } = useLocation()
  // A link to it counts again each time that it is followed.
  const target = isSelected ? key : isInUse
  const [isExpanded, setIsExpanded] = useState(Boolean(target))
  const [seenTarget, setSeenTarget] = useState(target)
  if (seenTarget !== target) {
    setSeenTarget(target)
    if (target) setIsExpanded(true)
  }
  const article = useRef<HTMLElement>(null)
  // It leaves the list once it is closed or the filter hides it.
  useFocusAfterUnmount(article, () => findingOrHeading(number))
  // Collapsing would unmount an open form or menu.
  const showsContent = !isClosed || isExpanded || isInUse

  return (
    <article
      ref={article}
      id={findingElementId(number)}
      tabIndex={-1}
      className={cn(
        "flex scroll-mt-4 flex-col gap-1 rounded-md bg-card px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:scroll-mt-16 max-md:px-3",
        showsContent ? "py-3" : "py-1.5",
        isClosed && "text-muted-foreground",
        isSelected && "ring-1 ring-foreground"
      )}
    >
      {isClosed ? (
        <ClosedFindingTitle
          finding={finding}
          isExpanded={showsContent}
          onToggle={() => setIsExpanded(!isExpanded)}
        />
      ) : (
        <FindingTitle finding={finding} />
      )}
      {showsContent && <FindingContent finding={finding} findings={findings} />}
    </article>
  )
}
