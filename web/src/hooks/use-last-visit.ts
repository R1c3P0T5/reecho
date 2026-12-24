import { createContext, useContext } from "react"

/** The last event of the visit before, null on the first visit in this browser. */
export const LastVisitContext = createContext<number | null>(null)

export const useLastVisit = () => useContext(LastVisitContext)
