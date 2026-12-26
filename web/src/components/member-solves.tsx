import type { MemberSolve } from "@/api"
import { CategoryPill } from "@/components/category-pill"
import { NameLink } from "@/components/name-link"
import { ShowAll } from "@/components/show-all"
import { UntrustedText } from "@/components/untrusted-text"
import { useShortened } from "@/hooks/use-shortened"
import { useText } from "@/i18n/language"

const shownAtFirst = 8

export function MemberSolves({ solves }: { solves: MemberSolve[] }) {
  const text = useText()
  const { shown, toggle } = useShortened(solves, shownAtFirst)
  return (
    <div className="@container flex flex-col pb-2 pl-5.5">
      <ul>
        {shown.map(({ id, name, category, points }) => (
          // A narrow list has the category and the points below the name.
          <li
            key={id}
            className="flex @md:grid @md:grid-cols-[minmax(0,1fr)_auto_5.5rem] flex-wrap items-center gap-x-3 py-1"
          >
            <NameLink
              to={`/challenges/${id}`}
              className="wrap-anywhere @max-md:basis-full"
            >
              <UntrustedText>{name}</UntrustedText>
            </NameLink>
            <span className="min-w-0 max-w-48">
              {category && <CategoryPill category={category} />}
            </span>
            <span className="ml-auto whitespace-nowrap text-right text-muted-foreground tabular-nums">
              {points !== null && text.pointCount(points)}
            </span>
          </li>
        ))}
      </ul>
      {toggle && (
        <ShowAll
          {...toggle}
          label={text.moreChallenges(solves.length - shownAtFirst)}
        />
      )}
    </div>
  )
}
