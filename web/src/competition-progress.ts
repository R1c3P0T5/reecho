import type { ListedCompetition } from "@/api"

/** The numbers of challenges that count, without the closed ones. */
export const solvedCount = ({ states }: ListedCompetition) => ({
  solved: states.solved,
  total:
    states.open + states.doing + states.stuck + states.review + states.solved,
})
