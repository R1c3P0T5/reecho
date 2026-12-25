import { useState } from "react"

import type { Comment } from "@/api"

/** Sends a comment, and tells which one the user sent last. */
export function useCommenting(
  onComment: (text: string) => Promise<Comment>,
  onSent?: () => void
) {
  const [sent, setSent] = useState<string>()
  return {
    sent,
    send: async (text: string) => {
      setSent((await onComment(text)).id)
      onSent?.()
    },
  }
}
