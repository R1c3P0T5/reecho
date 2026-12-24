import { createContext, useContext } from "react"

const nothing: ReadonlySet<number> = new Set()

/** The numbers of the findings on the page, which texts can link to. */
export const FindingNumbers = createContext(nothing)

export const useFindingNumbers = () => useContext(FindingNumbers)
