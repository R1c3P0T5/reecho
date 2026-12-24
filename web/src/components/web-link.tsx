import type { ReactNode } from "react"

import { OutsideLink } from "@/components/outside-link"

type Props = {
  url: URL
  /** The text of the link. */
  text: string
  children: ReactNode
}

/** Names the host behind a link whose text does not start with it. */
export function WebLink({ url, text, children }: Props) {
  const showsHost = [url.origin, url.host].some((start) =>
    `${text}/`.startsWith(`${start}/`)
  )
  return (
    <>
      <OutsideLink url={url}>{children}</OutsideLink>
      {!showsHost && (
        <span className="text-muted-foreground"> ({url.host})</span>
      )}
    </>
  )
}
