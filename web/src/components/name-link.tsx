import { cn } from "cn"
import { Link, type LinkProps } from "react-router"

/** Leads to what it names, and is underlined only under the pointer. */
export function NameLink({ className, ...props }: LinkProps) {
  return (
    <Link
      {...props}
      className={cn(
        "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    />
  )
}
