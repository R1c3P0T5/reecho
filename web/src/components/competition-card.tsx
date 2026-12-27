import { cn } from "cn"
import type { ComponentProps, ReactNode } from "react"
import { Link, type LinkProps } from "react-router"

import { UntrustedText } from "@/components/untrusted-text"

type Props = Omit<ComponentProps<"li">, "children"> & {
  name: string
  /** What the link of the name takes. */
  link: LinkProps
  /** Stands in a panel at the left, as high as the card. */
  logo?: ReactNode
  children: ReactNode
}

/** A card of a competition, which the link of its name opens from anywhere on it. */
export function CompetitionCard({
  name,
  link,
  logo,
  className,
  children,
  ...props
}: Props) {
  return (
    <li
      {...props}
      className={cn(
        "wrap-anywhere @container relative flex min-w-0 flex-col rounded-md border bg-card",
        className
      )}
    >
      {logo && (
        // Out of the flow, so that the text alone sets the height of the card.
        <div className="absolute inset-y-0 left-0 flex w-22 @md:w-40 items-center justify-center rounded-l-[calc(var(--radius-md)-1px)] border-r bg-muted p-2.5 @md:p-5">
          <div className="h-14 @md:h-18 max-h-full w-full">{logo}</div>
        </div>
      )}
      <div
        className={cn(
          "flex grow flex-col gap-2 p-4",
          logo && "pl-26 @md:pl-44"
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
      </div>
    </li>
  )
}
