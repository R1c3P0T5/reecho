import { createContext, useContext } from "react"

import { decoded } from "@/decoded"

/** A picture that this server holds, under the address that a text has for it. */
export type TextPicture = {
  address: string
  /** Where this server serves it. */
  src: string
  width: number
  height: number
}

/** The pictures of the text that is shown, which are not team files that it names. */
export const TextPictures = createContext<TextPicture[]>([])

/** The picture that the server holds for the address as a text has it. */
export function useTextPicture(address: string) {
  const pictures = useContext(TextPictures)
  // Reading HTML percent encodes some of an address.
  const wanted = decoded(address.trim())
  return pictures.find((picture) => decoded(picture.address) === wanted) ?? null
}
