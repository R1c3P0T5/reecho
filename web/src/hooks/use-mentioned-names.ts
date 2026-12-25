import { createContext, useContext } from "react"

/** The names that the server read as mentions in the text below. */
export const MentionedNames = createContext<readonly string[]>([])

export const useMentionedNames = () => useContext(MentionedNames)
