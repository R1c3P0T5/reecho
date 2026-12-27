import { cn } from "cn"
import type { ComponentProps, ReactNode } from "react"
import { Link, type LinkProps } from "react-router"

import { LogoTile } from "@/components/competition-logo"
import { CompetitionWeight } from "@/components/competition-weight"
import { Item, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item"
import { UntrustedText } from "@/components/untrusted-text"
import { useText } from "@/i18n/language"

type Props = Omit<ComponentProps<typeof Item>, "children" | "render"> & {
  name: string
  /** What the link of the name takes. */
  link: LinkProps
  /** The address of the logo. */
  logo: string | undefined
  /** Stands below the name. */
  description?: ReactNode
  /** When it runs. */
  schedule: ReactNode
  /** What else tells it apart. */
  details?: ReactNode
  /** Badges. */
  tags?: ReactNode
  weight: number | null
}

/**
 * A competition in a list, which the link of its name opens from anywhere on it.
 * A wide list sets its parts in columns, which line up over all rows.
 */
export function CompetitionRow({
  name,
  link,
  logo,
  description,
  schedule,
  details,
  tags,
  weight,
  className,
  ...props
}: Props) {
  return (
    <Item
      {...props}
      render={<li />}
      className={cn(
        "wrap-anywhere relative grid @4xl:grid-cols-[auto_minmax(0,1fr)_14rem_10rem_7rem_4rem] grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 gap-y-2 rounded-none border-0 border-border border-b px-4 py-3 last:border-b-0 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:focus-visible]:ring-inset",
        className
      )}
    >
      <ItemMedia className="@lg:row-span-2 self-start @4xl:row-span-1">
        <LogoTile name={name} src={logo} />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="line-clamp-none w-full font-semibold text-base">
          <h3 className="line-clamp-3 min-w-0">
            {/* Covers the whole row. */}
            <Link
              {...link}
              className="outline-none after:absolute after:inset-0"
            >
              <UntrustedText>{name}</UntrustedText>
            </Link>
          </h3>
        </ItemTitle>
        {description}
      </ItemContent>
      {/* In a wide list, what these hold are columns of the row. */}
      <div className="@lg:col-start-2 col-span-full flex @4xl:contents flex-col gap-2 @lg:gap-1">
        <ItemContent className="min-w-0 @max-4xl:flex-row @max-4xl:flex-wrap @max-lg:justify-between @max-4xl:gap-x-3">
          {schedule}
        </ItemContent>
        <div className="flex @4xl:contents items-end justify-between gap-3">
          <ItemContent className="min-w-0 @max-4xl:flex-row @max-4xl:flex-wrap @max-4xl:gap-x-3 text-muted-foreground">
            {details}
          </ItemContent>
          <div className="flex shrink-0 @4xl:flex-col @max-4xl:flex-wrap @4xl:items-start justify-end gap-1">
            {tags}
          </div>
        </div>
      </div>
      {/* Beside the name where the list is narrow. */}
      <div className="@max-4xl:col-start-3 @max-4xl:row-start-1 flex @max-4xl:self-start justify-end">
        {weight !== null && (
          <CompetitionWeight
            weight={weight}
            className="@max-4xl:flex-col-reverse @max-4xl:items-end @max-4xl:gap-0"
            // The title of the column says it in a wide list.
            wordClassName="@4xl:sr-only @max-4xl:text-xs"
          />
        )}
      </div>
    </Item>
  )
}

/** One panel, whose rows know its width. */
export function CompetitionRowList({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <ul className="overflow-hidden rounded-xl border bg-card">{children}</ul>
    </div>
  )
}

/** Stands over the weights of a wide list. The rows tell a screen reader. */
export function WeightColumnTitle() {
  const text = useText()
  return (
    <span
      aria-hidden="true"
      className="@4xl:block hidden pr-[calc(--spacing(4)+1px)] text-muted-foreground text-xs"
    >
      {text.ctftime.weight}
    </span>
  )
}
