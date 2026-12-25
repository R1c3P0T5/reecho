type Position = Required<Pick<ScrollToOptions, "left" | "top">>

/** Where the user left each area that scrolls, by the key of the location and the name of the area. */
const positions = new Map<string, Position>()

const idOf = (locationKey: string, area: string) => `${locationKey} ${area}`

export const scrollPosition = (locationKey: string, area: string) =>
  positions.get(idOf(locationKey, area))

/** Saves the position now and whenever it changes. Returns how to stop. */
export function saveScrollPosition(
  locationKey: string,
  area: string,
  element: Element
) {
  const save = () => {
    positions.set(idOf(locationKey, area), {
      left: element.scrollLeft,
      top: element.scrollTop,
    })
  }
  // Only the document fires its scroll events elsewhere than on the element.
  const target = element === document.documentElement ? document : element
  save()
  target.addEventListener("scroll", save, { passive: true })
  return () => target.removeEventListener("scroll", save)
}
