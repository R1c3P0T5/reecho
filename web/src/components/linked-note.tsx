import { LinkedText } from "@/components/linked-text"
import { visibleText } from "@/visible-text"

/** A line that a member wrote, with links to the findings that it names. */
export function LinkedNote({ children }: { children: string }) {
  return (
    <bdi>
      <LinkedText>{visibleText(children)}</LinkedText>
    </bdi>
  )
}
