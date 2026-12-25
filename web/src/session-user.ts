import type { User } from "@/api"

let user: User | undefined

/** The user whose session cookie a request carries, as far as this tab knows. */
export const sessionUser = () => user

export function setSessionUser(next?: User) {
  user = next
}
