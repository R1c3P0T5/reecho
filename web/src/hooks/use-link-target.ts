import { createContext, useContext } from "react"

import type { Attachment } from "@/api"
import { isRelativeAddress, webAddress } from "@/web-address"

export type LinkTarget = URL | Attachment

/** What the relative links of a text from the organizers lead to. */
export type RelativeTargets = {
  /** The files of the challenge that are stored here. */
  files: Attachment[]
  /** The page on CTFd that shows the text, or null without a connection. */
  page: URL | null
}

export const RelativeTargets = createContext<RelativeTargets | null>(null)

function findFile(address: string, files: Attachment[]) {
  const site = "http://ctfd.invalid"
  const url = webAddress(address, new URL("/challenges", site))
  if (url?.origin !== site) return
  let path: string
  try {
    path = decodeURIComponent(url.pathname)
  } catch {
    return
  }
  return files.find(
    (file) => file.external_path === path && file.versions.length > 0
  )
}

/** Reads what a link leads to: an address on the web, a file that is stored here, or nothing. */
export function useLinkTarget(address: string): LinkTarget | null {
  const targets = useContext(RelativeTargets)
  if (!targets || !isRelativeAddress(address)) return webAddress(address)
  const file = findFile(address, targets.files)
  return file ?? (targets.page && webAddress(address, targets.page))
}
