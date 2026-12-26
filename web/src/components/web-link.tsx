import type { ReactNode } from "react"

import { OutsideLink } from "@/components/outside-link"

type Props = {
  url: URL
  /** The text of the link. */
  text: string
  /** Stands in a sentence or running text. */
  inText?: boolean
  children: ReactNode
}

/** Names the host behind a link whose text does not start with it. */
export function WebLink({ url, text, inText, children }: Props) {
  const showsHost = [url.origin, url.host].some((start) =>
    `${text}/`.startsWith(`${start}/`)
  )
  return (
    <>
      <OutsideLink url={url} inText={inText}>
        {children}
      </OutsideLink>
      {!showsHost && (
        <span className="text-muted-foreground"> ({url.host})</span>
      )}
    </>
  )
}
