import { createContext, useContext } from "react"

export const noFindings: ReadonlySet<number> = new Set()

/** The numbers of the findings on the page, which texts can link to. */
export const FindingNumbers = createContext(noFindings)

export const useFindingNumbers = () => useContext(FindingNumbers)

/** The page that holds the findings, unless it is the one with the text. */
export const FindingsPath = createContext<string | undefined>(undefined)
