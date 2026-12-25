import type { Solver } from "@/api"
import { ActorLabel } from "@/components/actor-label"
import { MemberAvatar } from "@/components/member-avatar"
import { useText } from "@/i18n/language"

/** Says who solved a challenge. */
export function CardSolver({ solver: { id, name } }: { solver: Solver }) {
  const text = useText()
  return (
    <p className="flex text-foreground">
      <span className="sr-only">{text.solver} </span>
      <ActorLabel
        avatar={id && <MemberAvatar userId={id} name={name} />}
        name={name}
      />
    </p>
  )
}
