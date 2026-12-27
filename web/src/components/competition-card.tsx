import { cn } from "cn"
import type { ComponentProps, ReactNode } from "react"
import { Link, type LinkProps } from "react-router"

import { UntrustedText } from "@/components/untrusted-text"

type Props = Omit<ComponentProps<"li">, "children"> & {
  name: string
  /** What the link of the name takes. */
  link: LinkProps
  children: ReactNode
}

/** A card of a competition, which the link of its name opens from anywhere on it. */
export function CompetitionCard({
  name,
  link,
  className,
  children,
  ...props
}: Props) {
  return (
    <li
      {...props}
      className={cn(
        "wrap-anywhere relative flex min-w-0 flex-col gap-2 rounded-md border bg-card p-4",
        className
      )}
    >
      <h3 className="font-semibold text-lg leading-7">
        {/* Covers the whole card. */}
        <Link
          {...link}
          className="outline-none after:absolute after:-inset-px after:rounded-md hover:after:border hover:after:border-line focus-visible:after:border-2 focus-visible:after:border-ring"
        >
          <UntrustedText>{name}</UntrustedText>
        </Link>
      </h3>
      {children}
    </li>
  )
}
