import { cn } from "cn"
import { Link, type LinkProps } from "react-router"

/** Leads to what it names, and is underlined only under the pointer or with the focus. */
export function NameLink({ className, ...props }: LinkProps) {
  return <Link {...props} className={cn("standalone-link", className)} />
}
