import { createContext, useContext } from "react"

import type { Member } from "@/api"

/** Each member of the team by ID. */
export const MembersById = createContext<ReadonlyMap<string, Member>>(new Map())

export const useMembersById = () => useContext(MembersById)
