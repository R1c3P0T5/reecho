import { createContext, useContext } from "react"

import type { Specialty } from "@/specialties"

/** The specialties of each member of the team by ID. */
export const MemberSpecialties = createContext<
  ReadonlyMap<string, Specialty[]>
>(new Map())

export const useMemberSpecialties = () => useContext(MemberSpecialties)
