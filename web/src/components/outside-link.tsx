import type { ReactNode } from "react"

type Props = { url: URL; children: ReactNode }

export function OutsideLink({ url, children }: Props) {
  return (
    <a
      href={url.href}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-sm underline decoration-muted-foreground underline-offset-3 outline-none hover:decoration-current focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </a>
  )
}
