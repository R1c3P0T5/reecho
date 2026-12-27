import type { ReactNode } from "react"

import { NameLink } from "@/components/name-link"

/** The ID of the link, for the focus on the way back from the event. */
export const ctftimeEventLinkId = (number: number) => `ctftime-${number}`

/** What a link to the form for a competition with the values of the event takes. */
export const ctftimeEventLink = (number: number) => ({
  id: ctftimeEventLinkId(number),
  to: { search: `?event=${number}` },
  state: { fromList: true },
})

type Props = { number: number; children: ReactNode }

/** Leads to the form for a competition with the values of the event. */
export function CTFtimeEventLink({ number, children }: Props) {
  return <NameLink {...ctftimeEventLink(number)}>{children}</NameLink>
}
