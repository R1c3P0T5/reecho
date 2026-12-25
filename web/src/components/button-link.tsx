import { cn } from "cn"
import { Link, type LinkProps } from "react-router"

import { buttonVariants } from "@/components/ui/button"

type Props = LinkProps & { size?: "sm" | "default" | "lg" }

/** Leads to another page and stands among buttons. */
export function ButtonLink({ size = "lg", className, ...props }: Props) {
  return (
    <Link
      {...props}
      className={cn(
        buttonVariants({ variant: "outline", size }),
        "border-input max-md:min-h-10",
        className
      )}
    />
  )
}
