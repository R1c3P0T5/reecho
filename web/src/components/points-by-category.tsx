import type { Challenge } from "@/api"
import { categoriesOf, isSameCategory } from "@/categories"
import { competitionPath } from "@/competition-path"
import { CategoryIcon } from "@/components/category-icon"
import { DashboardSection } from "@/components/dashboard-section"
import { NameLink } from "@/components/name-link"
import { StateIcon, StateLabel } from "@/components/state-label"
import { UntrustedText } from "@/components/untrusted-text"
import { useCompetition } from "@/hooks/use-competition"
import { useLanguage, useText } from "@/i18n/language"
import { pointsOf } from "@/points"

/** From solved to open. Closed challenges are out of the game. */
const barStates = ["solved", "review", "doing", "stuck", "open"] as const

const stateFill: Record<(typeof barStates)[number], string> = {
  solved: "bg-solved",
  review: "bg-review",
  doing: "bg-doing",
  stuck: "bg-stuck",
  open: "border border-open",
}

/** The points in each category, with the most valuable one first. */
function pointsByCategory(challenges: Challenge[]) {
  return ["", ...categoriesOf(challenges)]
    .map((category) => {
      const own = challenges.filter((each) =>
        isSameCategory(each.category, category)
      )
      const parts = barStates
        .map((state) => ({
          state,
          points: pointsOf(own.filter((each) => each.state === state)),
        }))
        .filter(({ points }) => points > 0)
      return { category, total: pointsOf(own), parts }
    })
    .filter(({ total }) => total > 0)
    .sort((one, other) => other.total - one.total)
}

type CategoryPoints = ReturnType<typeof pointsByCategory>[number]

export function PointsByCategory({ challenges }: { challenges: Challenge[] }) {
  const text = useText().dashboard
  const categories = pointsByCategory(
    challenges.filter(({ state }) => state !== "closed")
  )
  return (
    <DashboardSection title={text.pointsByCategory}>
      {categories.length > 0 ? (
        <>
          <ul
            aria-hidden="true"
            className="flex flex-wrap gap-x-4 supporting-text"
          >
            {barStates.map((state) => (
              <li key={state}>
                <StateLabel state={state} />
              </li>
            ))}
          </ul>
          <ul>
            {categories.map((points) => (
              <CategoryItem
                key={points.category}
                {...points}
                most={categories[0].total}
              />
            ))}
          </ul>
        </>
      ) : (
        <p className="border-y py-2 text-muted-foreground">{text.noPoints}</p>
      )}
    </DashboardSection>
  )
}

type CategoryItemProps = CategoryPoints & {
  /** The points of the most valuable category, which fills the width. */
  most: number
}

function CategoryItem({ category, total, parts, most }: CategoryItemProps) {
  const text = useText()
  const { language } = useLanguage()
  const { competition } = useCompetition()
  const format = (points: number) => points.toLocaleString(language)
  const filter = new URLSearchParams({ category })

  return (
    <li className="grid grid-cols-[7.5rem_minmax(0,1fr)_3rem] gap-x-3 gap-y-1 py-2 sm:grid-cols-[8rem_minmax(0,1fr)_3.5rem] sm:gap-x-4">
      {category ? (
        <p className="flex items-start gap-1.5">
          <CategoryIcon
            category={category}
            className="mt-1 size-3.5 shrink-0 text-muted-foreground"
          />
          <span className="wrap-anywhere min-w-0">
            <NameLink to={`${competitionPath(competition)}?${filter}`}>
              <UntrustedText>{category}</UntrustedText>
            </NameLink>
          </span>
        </p>
      ) : (
        <p className="wrap-anywhere pl-5 text-muted-foreground">
          {text.dashboard.noCategory}
        </p>
      )}
      <div className="flex flex-col gap-1">
        <div
          aria-hidden="true"
          className="mt-0.5 flex h-4 gap-0.5"
          style={{ width: `${(total / most) * 100}%` }}
        >
          {parts.map(({ state, points }) => (
            <span
              key={state}
              className={`min-w-1 rounded-[2px] ${stateFill[state]}`}
              style={{ flexGrow: points, flexBasis: 0 }}
            />
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-3 supporting-text text-muted-foreground tabular-nums">
          {parts.map(({ state, points }) => (
            <li key={state} className="flex items-center gap-1">
              <StateIcon state={state} className="size-3" />
              <span className="sr-only">{text.states[state]}</span>
              {format(points)}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-right tabular-nums">{format(total)}</p>
    </li>
  )
}
