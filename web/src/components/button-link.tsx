import { cn } from "cn"
import { Link, type LinkProps } from "react-router"

import { buttonVariants } from "@/components/ui/button"

/** Leads to another page and stands among buttons. */
export function ButtonLink(props: LinkProps) {
  return (
    <Link
      {...props}
      className={cn(
        buttonVariants({ variant: "outline", size: "lg" }),
        "border-input max-md:min-h-10"
      )}
    />
  )
}
