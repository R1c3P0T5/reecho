import type { ReactNode } from "react"

type Props = {
  url: URL
  /** Stands in a sentence or running text. */
  inText?: boolean
  children: ReactNode
}

export function OutsideLink({ url, inText, children }: Props) {
  return (
    <a
      href={url.href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        inText ? "inline-link" : "standalone-link font-medium text-foreground"
      }
    >
      {children}
    </a>
  )
}
