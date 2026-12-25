import { ArrowLeftIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Link, type LinkProps } from "react-router"

/** Leads up from a page, and stands above its heading. */
export function BackLink({
  to,
  children,
}: {
  to: LinkProps["to"]
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className="-my-1 flex items-center gap-1.5 self-start rounded-sm py-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-10"
    >
      <ArrowLeftIcon className="size-3.5 shrink-0" aria-hidden="true" />
      {children}
    </Link>
  )
}
