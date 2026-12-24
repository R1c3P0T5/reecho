import { createContext, useContext } from "react"

export const noFindings: ReadonlySet<number> = new Set()

/** The numbers of the findings on the page, which texts can link to. */
export const FindingNumbers = createContext(noFindings)

export const useFindingNumbers = () => useContext(FindingNumbers)
