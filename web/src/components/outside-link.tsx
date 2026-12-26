import { ArrowUpRightIcon } from "lucide-react"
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
      {!inText && (
        <ArrowUpRightIcon
          className="ml-0.5 inline size-3.5 align-[-0.125em]"
          aria-hidden="true"
        />
      )}
    </a>
  )
}
