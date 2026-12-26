import { createContext, type RefObject, useContext } from "react"

import { useCompletion } from "@/hooks/use-completion"
import { matchingNames, mentionAt } from "@/mentions"

type Mentionable = {
  names: readonly string[]
  /** Those listed before the others. */
  first: ReadonlySet<string>
}

/** The names that the fields below offer after @. Without any, they offer nothing. */
export const MentionableNames = createContext<Mentionable>({
  names: [],
  first: new Set(),
})

export function useMentionCompletion(
  field: RefObject<HTMLTextAreaElement | null>,
  value: string
) {
  const { names, first } = useContext(MentionableNames)
  return useCompletion(field, value, {
    signAt: mentionAt,
    matching: (typed) =>
      matchingNames(names, typed).sort(
        (a, b) => Number(first.has(b)) - Number(first.has(a))
      ),
    write: (name: string) => `@${name}`,
    isWritten: (name, typed) => typed.toLowerCase() === name.toLowerCase(),
  })
}
