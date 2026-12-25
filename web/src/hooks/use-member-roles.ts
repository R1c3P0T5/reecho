import { createContext, useContext } from "react"

import type { Role } from "@/api"

/** The role of each member of the team by ID. */
export const MemberRoles = createContext<ReadonlyMap<string, Role>>(new Map())

export const useMemberRoles = () => useContext(MemberRoles)
