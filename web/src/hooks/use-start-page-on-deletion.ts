import { useEffect } from "react"
import { useNavigate } from "react-router"

import { type Board, isGone } from "@/api"
import type { Loaded } from "@/loaded"

/** Leaves the pages of a competition that was there and is gone, as after a deletion by someone else. */
export function useStartPageOnDeletion(
  board: Loaded<Board>,
  wasShown: boolean
) {
  const navigate = useNavigate()
  const isDeleted =
    wasShown && board.state === "failed" && isGone(board.failure)

  useEffect(() => {
    if (isDeleted) navigate("/", { replace: true })
  }, [isDeleted, navigate])
}
