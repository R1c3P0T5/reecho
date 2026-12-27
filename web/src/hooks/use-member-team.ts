import { createContext, useContext } from "react"

/** The ID of the team whose members are known. */
export const MemberTeam = createContext("")

export const useMemberTeam = () => useContext(MemberTeam)
