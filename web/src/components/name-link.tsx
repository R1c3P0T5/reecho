import { cn } from "cn"
import { Link, type LinkProps } from "react-router"

/** Leads to what it names. */
export function NameLink({ className, ...props }: LinkProps) {
  return (
    <Link {...props} className={cn("standalone-link font-medium", className)} />
  )
}
