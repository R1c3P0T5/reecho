import type { CompetitionLink } from "@/api"
import { webAddress } from "@/web-address"

/** `key` tells two rows apart that hold the same text. */
export type EnteredLink = CompetitionLink & { key: number }

export const maxLinks = 10
const maxAddressCharacters = 2000
export const maxLabelCharacters = 64

/** The server takes neither in a line. */
const control = /[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/u
/** Hangul fillers are letters without a glyph. */
const visible = /(?!\p{Default_Ignorable_Code_Point})[\p{L}\p{N}\p{P}\p{S}]/u

let lastKey = 0

export const enterLink = (
  { label, url }: CompetitionLink = { label: "", url: "" }
): EnteredLink => ({ label, url, key: ++lastKey })

export const isEmptyLink = ({ label, url }: CompetitionLink) =>
  !label.trim() && !url.trim()

export const isLinkLabel = (label: string) =>
  visible.test(label) && !control.test(label)

export const isLongLinkLabel = (label: string) =>
  [...label].length > maxLabelCharacters

/** A browser reads "https:/host" and "http://@host" as addresses too, and the server does not. */
export const isLinkAddress = (address: string) =>
  /^https?:\/\/[^/\\\s]\S*$/i.test(address) &&
  !/^https?:\/\/[^/\\?#]*@/i.test(address) &&
  !control.test(address) &&
  [...address].length <= maxAddressCharacters &&
  webAddress(address) !== null

export const readLinks = (entered: EnteredLink[]): CompetitionLink[] =>
  entered
    .filter((link) => !isEmptyLink(link))
    .map(({ label, url }) => ({ label: label.trim(), url: url.trim() }))
