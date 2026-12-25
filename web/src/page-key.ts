import type { Location } from "react-router"

/** Names the page at a location. A page keeps its name while its address is corrected. */
export const pageKeyOf = ({ pathname, state }: Location): string =>
  state?.pageKey ?? pathname
