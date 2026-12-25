import { cn } from "cn"
import { MemberCard } from "@/components/member-card"
import { useMemberNames } from "@/hooks/use-member-names"
import { useViewer } from "@/hooks/use-viewer"

/** A mention as it was typed, in another color for the viewer. It opens the card of the member. */
export function Mention({
  name,
  children,
}: {
  name: string
  children: string
}) {
  const viewer = useViewer()
  const userId = [...useMemberNames()].find(([, each]) => each === name)?.[0]
  const isViewer = userId === viewer.id
  const Element = isViewer ? "mark" : "strong"
  const highlighted = (
    <Element
      className={cn(
        "rounded-sm box-decoration-clone px-0.5 font-semibold text-foreground",
        isViewer ? "bg-own-mention" : "bg-mention"
      )}
    >
      {children}
    </Element>
  )
  if (!userId) return highlighted
  return <MemberCard userId={userId}>{highlighted}</MemberCard>
}
