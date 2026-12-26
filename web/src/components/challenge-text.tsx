import { useMemo } from "react"

import { challengePictureAddress, type FullChallenge } from "@/api"
import { OrganizerText } from "@/components/organizer-text"

type Props = {
  challenge: FullChallenge
  /** Tells this text from the others on the page. */
  name: string
  children: string
  /** The level of the heading that the text belongs to. */
  headingsBelow: number
}

/** The description or a hint of a challenge. */
export function ChallengeText({ challenge, ...text }: Props) {
  const { id, competition, attachments } = challenge
  const pictures = useMemo(
    () =>
      challenge.pictures.map((picture) => ({
        ...picture,
        src: challengePictureAddress(id, picture.sha256),
      })),
    [id, challenge.pictures]
  )
  return (
    <OrganizerText
      competitionId={competition}
      files={attachments}
      pictures={pictures}
      {...text}
    />
  )
}
