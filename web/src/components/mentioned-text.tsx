import { LinkedText } from "@/components/linked-text"
import { Mention } from "@/components/mention"
import { useMentionedNames } from "@/hooks/use-mentioned-names"
import { inOrder } from "@/in-order"
import { splitMentions } from "@/mentions"

/** Marks the members that the text mentions, and links #3 to that finding. */
export function MentionedText({ children }: { children: string }) {
  const names = useMentionedNames()
  if (names.length === 0) return <LinkedText>{children}</LinkedText>
  return inOrder(splitMentions(children, names), ({ text, name }) =>
    name ? (
      <Mention name={name}>{text}</Mention>
    ) : (
      <LinkedText>{text}</LinkedText>
    )
  )
}
