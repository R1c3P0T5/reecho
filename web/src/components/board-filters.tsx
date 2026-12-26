import { type FocusEvent, useRef } from "react"

import type { BoardChallenge } from "@/api"
import { type BoardFilter, isFiltering, noFilter } from "@/board-filter"
import { categoriesOf, knownCategory } from "@/categories"
import { needsAttention } from "@/claims"
import { BoardSearch } from "@/components/board-search"
import { CategoryIcon } from "@/components/category-icon"
import { FilterMenu } from "@/components/filter-menu"
import { FilterToggle } from "@/components/filter-toggle"
import { Button } from "@/components/ui/button"
import { hasFlagToCheck } from "@/flags"
import { useMemberNames } from "@/hooks/use-member-names"
import { useNow } from "@/hooks/use-now"
import { useText } from "@/i18n/language"

type Props = {
  challenges: BoardChallenge[]
  filter: BoardFilter
  onChange: (change: Partial<BoardFilter>) => void
}

export function BoardFilters({ challenges, filter, onChange }: Props) {
  const text = useText()
  const memberNames = useMemberNames()
  const search = useRef<HTMLInputElement>(null)
  const now = useNow()
  const categories = categoriesOf(challenges)

  function clear() {
    // The button is about to go.
    search.current?.focus()
    onChange(noFilter)
  }

  // Firefox leaves a control that is partly out of view where it is.
  function reveal({ currentTarget, target }: FocusEvent) {
    // Menus are outside this element, and a press must not move its own button.
    if (currentTarget.contains(target) && target.matches(":focus-visible")) {
      target.scrollIntoView({ block: "nearest", inline: "nearest" })
    }
  }

  return (
    <search className="flex min-w-0 flex-wrap items-center gap-2 max-md:order-last max-md:w-full">
      <BoardSearch
        ref={search}
        value={filter.text}
        onChange={(entered) => onChange({ text: entered })}
      />
      {/* A phone scrolls these sideways. The fade shows that the row goes on. */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: it only follows the focus of its buttons */}
      <div
        onFocus={reveal}
        className="max-md:no-scrollbar max-md:mask-[linear-gradient(to_left,transparent,black_--spacing(8))] max-md:-mx-4 max-md:-my-1 flex items-center gap-2 max-md:w-[calc(100%+--spacing(8))] max-md:scroll-px-8 max-md:overflow-x-auto max-md:py-1 max-md:pr-8 max-md:pl-4 md:contents"
      >
        <FilterMenu
          label={text.category}
          anyLabel={text.anyCategory}
          options={categories.map((name) => ({
            value: name,
            label: name,
            icon: <CategoryIcon category={name} className="size-3.5" />,
          }))}
          value={knownCategory(filter.category, categories)}
          onChange={(category) => onChange({ category })}
        />
        <FilterMenu
          label={text.whoIsWorking}
          anyLabel={text.anyMember}
          options={[...memberNames].map(([value, label]) => ({ value, label }))}
          value={filter.member}
          onChange={(member) => onChange({ member })}
        />
        <FilterToggle
          label={text.needsAttention}
          count={challenges.filter((each) => needsAttention(each, now)).length}
          active={filter.attention !== ""}
          onChange={(active) => onChange({ attention: active ? "true" : "" })}
        />
        <FilterToggle
          label={text.flagToCheck}
          count={challenges.filter(hasFlagToCheck).length}
          active={filter.unsubmitted !== ""}
          onChange={(active) => onChange({ unsubmitted: active ? "true" : "" })}
        />
        {isFiltering(filter) && (
          <Button variant="ghost" onClick={clear}>
            {text.clearFilters}
          </Button>
        )}
      </div>
    </search>
  )
}
