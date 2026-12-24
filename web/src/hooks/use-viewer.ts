import { createContext, useContext } from "react"

/** The user as a member of the team that the page is about. */
export type Viewer = { id: string; isCaptain: boolean }

export const ViewerContext = createContext<Viewer>({ id: "", isCaptain: false })

export const useViewer = () => useContext(ViewerContext)
