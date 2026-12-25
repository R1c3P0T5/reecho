import { createContext, useContext } from "react"

import { type ChallengePicture, challengePictureAddress } from "@/api"
import { decoded } from "@/decoded"

/** The stored pictures of the challenge whose text from the organizers is shown. */
export type ChallengePictures = {
  challengeId: string
  pictures: ChallengePicture[]
}

export const ChallengePictures = createContext<ChallengePictures | null>(null)

/** The copy of a picture that the server holds, for the address as a text has it. */
export function useChallengePicture(address: string) {
  const challenge = useContext(ChallengePictures)
  // Reading HTML percent encodes some of an address.
  const wanted = decoded(address.trim())
  const picture = challenge?.pictures.find((p) => decoded(p.address) === wanted)
  if (!challenge || !picture) return null
  return {
    ...picture,
    src: challengePictureAddress(challenge.challengeId, picture.sha256),
  }
}
