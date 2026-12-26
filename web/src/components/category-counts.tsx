import type { MemberSolve } from "@/api"
import { CategoryPill } from "@/components/category-pill"
import { groupBy } from "@/group-by"
import { useText } from "@/i18n/language"

/** How many challenges of each category, the most first. */
export function CategoryCounts({ solves }: { solves: MemberSolve[] }) {
  const text = useText()
  const categories = [
    ...groupBy(solves, ({ category }) => category.toLowerCase()).values(),
  ].sort((one, other) => other.length - one.length)
  return (
    <ul
      aria-label={text.memberPage.solvedByCategory}
      className="flex flex-wrap gap-x-3 gap-y-1 pt-1 pl-5.5"
    >
      {categories.map((ofCategory) => {
        const [{ category }] = ofCategory
        return (
          <li key={category.toLowerCase()} className="flex min-w-0 gap-1">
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
