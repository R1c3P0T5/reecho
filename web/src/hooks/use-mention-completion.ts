import { createContext, type RefObject, useContext } from "react"

import { useCompletion } from "@/hooks/use-completion"
import { matchingNames, mentionAt } from "@/mentions"

/** The names that the fields below offer after @. Without any, they offer nothing. */
export const MentionableNames = createContext<readonly string[]>([])

export function useMentionCompletion(
  field: RefObject<HTMLTextAreaElement | null>,
  value: string
) {
  const names = useContext(MentionableNames)
  return useCompletion(field, value, {
    signAt: mentionAt,
    matching: (typed) => matchingNames(names, typed),
    write: (name: string) => `@${name}`,
    isWritten: (name, typed) => typed.toLowerCase() === name.toLowerCase(),
  })
}
