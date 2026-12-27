import { cn } from "cn"

import type { MemberSolve } from "@/api"
import { categoryKey } from "@/categories"
import { CategoryPill } from "@/components/category-pill"
import { groupBy } from "@/group-by"
import { useText } from "@/i18n/language"

type Props = { solves: MemberSolve[]; className?: string }

/** How many challenges of each category, the most first. A category is spelled as in its first solve. */
export function CategoryCounts({ solves, className }: Props) {
  const text = useText()
  const categories = [
    ...groupBy(solves, ({ category }) => categoryKey(category)).values(),
  ].sort((one, other) => other.length - one.length)
  return (
    <ul
      aria-label={text.memberPage.solvedByCategory}
      className={cn("flex flex-wrap gap-x-3 gap-y-1", className)}
    >
      {categories.map((ofCategory) => {
        const [{ category }] = ofCategory
        return (
          <li key={categoryKey(category)} className="flex min-w-0 gap-1">
            <CategoryPill category={category || text.dashboard.noCategory} />
            <span className="text-muted-foreground tabular-nums">
              {ofCategory.length}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
