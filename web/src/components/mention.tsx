import { cn } from "cn"
import { useMemberNames } from "@/hooks/use-member-names"
import { useViewer } from "@/hooks/use-viewer"

/** The text as it was typed, highlighted in another color where it means the viewer. */
export function Mention({
  name,
  children,
}: {
  name: string
  children: string
}) {
  const viewer = useViewer()
  const isViewer = useMemberNames().get(viewer.id) === name
  const Element = isViewer ? "mark" : "strong"
  return (
    <Element
      className={cn(
        "rounded-sm box-decoration-clone px-0.5 font-semibold text-foreground",
        isViewer ? "bg-own-mention" : "bg-mention"
      )}
    >
      {children}
    </Element>
  )
}
