import { useSearchParams } from "react-router"

import { type NotificationFilter, notificationFilters } from "@/api"

/** The filter of the notifications page, which its URL keeps. Undefined for all. */
export function useNotificationFilter() {
  const [params, setParams] = useSearchParams()
  const shown = notificationFilters.find(
    (each) => each === params.get("filter")
  )
  const show = (filter?: NotificationFilter) =>
    setParams(filter ? { filter } : {}, { replace: true })
  return [shown, show] as const
}
