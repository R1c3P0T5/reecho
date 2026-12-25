import { useSyncExternalStore } from "react"

import { currentUploads, subscribeToUploads } from "@/uploads"

export const useUploads = () =>
  useSyncExternalStore(subscribeToUploads, currentUploads)
