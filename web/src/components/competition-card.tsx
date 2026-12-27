import { cn } from "cn"
import type { ComponentProps, ReactNode } from "react"
import { Link, type LinkProps } from "react-router"

import { LogoTile } from "@/components/competition-logo"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { UntrustedText } from "@/components/untrusted-text"

type Props = Omit<ComponentProps<"li">, "children"> & {
  name: string
  /** What the link of the name takes. */
  link: LinkProps
  /** The address of the logo. */
  logo: string | undefined
  /** Stands below the name. */
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

/**
 * A card of a competition, which the link of its name opens from anywhere on it.
 * Its header, content and footer take three rows of the grid, so that the same
 * fact stands at the same height in the cards beside it.
 */
export function CompetitionCard({
  name,
  link,
  logo,
  description,
  footer,
  className,
  children,
  ...props
}: Props) {
  return (
    <li
      {...props}
      className={cn(
        "wrap-anywhere row-span-3 grid min-w-0 grid-rows-subgrid rounded-xl",
        className
      )}
    >
      <Card className="relative row-span-3 grid grid-rows-subgrid hover:ring-line has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
        <CardHeader className="has-data-[slot=card-description]:grid-rows-[auto_1fr] grid-cols-[auto_minmax(0,1fr)] gap-x-3">
          <div className="row-span-2">
            <LogoTile name={name} src={logo} />
          </div>
          <CardTitle className="font-semibold">
            <h3 className="line-clamp-3">
              {/* Covers the whole card. */}
              <Link
                {...link}
                className="outline-none after:absolute after:inset-0"
              >
                <UntrustedText>{name}</UntrustedText>
              </Link>
            </h3>
          </CardTitle>
          {description && (
            <CardDescription className="flex flex-col gap-1">
              {description}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-2">{children}</CardContent>
        {footer && (
          <CardFooter className="min-h-11 justify-between gap-3 py-2.5">
            {footer}
          </CardFooter>
        )}
      </Card>
    </li>
  )
}
