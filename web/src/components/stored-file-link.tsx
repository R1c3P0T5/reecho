import { type ReactNode, useContext } from "react"

import { type Attachment, attachmentAddress } from "@/api"
import { DeletedChallenge } from "@/components/challenge-fieldset"
import { UntrustedText } from "@/components/untrusted-text"

type Props = {
  file: Attachment
  /** The text of the link. */
  text: string
  /** Stands in a sentence or running text. */
  inText?: boolean
  children: ReactNode
}

/** Downloads the newest content of a file, and names a file that the text does not name. */
export function StoredFileLink({ file, text, inText, children }: Props) {
  const current = file.versions.at(-1)
  // The content goes away with the challenge.
  if (useContext(DeletedChallenge) || !current) return children
  return (
    <>
      <a
        href={attachmentAddress(file.id, current.version)}
        download
        className={
          inText ? "inline-link" : "standalone-link font-medium text-foreground"
        }
      >
        {children}
      </a>
      {text.trim() !== file.name && (
        <span className="text-muted-foreground">
          {" "}
          (<UntrustedText>{file.name}</UntrustedText>)
        </span>
      )}
    </>
  )
}
