import { createContext, useContext } from "react"

/** The name of each member of the team by ID. */
export const MemberNames = createContext<ReadonlyMap<string, string>>(new Map())

export const useMemberNames = () => useContext(MemberNames)
