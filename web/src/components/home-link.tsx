import { cn } from "cn"
import type { ReactNode } from "react"
import { Link } from "react-router"

import { productName } from "@/components/page-title"
import { useText } from "@/i18n/language"

type Props = { className: string; children: ReactNode }

/** The product's mark or name, which leads to Home. */
export function HomeLink({ className, children }: Props) {
  const text = useText()
  return (
    <Link
      to="/"
      // The name on screen comes first, for those who speak it to the browser.
      aria-label={`${productName} ${text.home}`}
      className={cn(
        "flex items-center rounded-md font-semibold outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        className
      )}
    >
      {children}
    </Link>
  )
}
