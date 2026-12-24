import { useState } from "react"

/** Shows the first items of a long list until the user asks for all. */
export function useShortened<Item>(items: Item[], most: number) {
  const [showsAll, setShowsAll] = useState(false)
  return {
    shown: showsAll ? items : items.slice(0, most),
    toggle: items.length > most && {
      showsAll,
      count: items.length,
      onToggle: () => setShowsAll(!showsAll),
    },
  }
}
