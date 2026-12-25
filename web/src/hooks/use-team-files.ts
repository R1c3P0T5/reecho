import { createContext, useContext } from "react"

import type { Attachment } from "@/api"
import { decoded } from "@/decoded"

const noFiles: Attachment[] = []

/** The files that a text on the page can name, as if they were in one directory. */
export const TeamFiles = createContext(noFiles)

/** The file that a link or picture in a text names. A name can hold a percent sign itself. */
export function useTeamFile(address: string) {
  const files = useContext(TeamFiles)
  const name = address.replace(/^\.\//, "")
  return (
    files.find((file) => file.name === name) ??
    files.find((file) => file.name === decoded(name))
  )
}
