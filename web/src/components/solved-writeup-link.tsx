import { cn } from "cn"
import { PencilIcon } from "lucide-react"
import { Link } from "react-router"

import type { FullChallenge } from "@/api"
import { buttonVariants } from "@/components/ui/button"
import { useTakeLostFocus } from "@/hooks/use-take-lost-focus"
import { useText } from "@/i18n/language"
import { writeupPath } from "@/writeup-path"

/** Leads from a solved challenge to writing its writeup, or to reading it. */
export function SolvedWriteupLink({ challenge }: { challenge: FullChallenge }) {
  const text = useText().writeup
  const { writeup } = challenge
  // A solve removes "Start work".
  const link = useTakeLostFocus<HTMLAnchorElement>()
  return (
    <Link
      ref={link}
      to={writeupPath(challenge.id)}
      state={writeup ? undefined : { isWriting: true }}
      className={cn(
        buttonVariants({
          variant: writeup ? "outline" : "default",
          size: "sm",
        }),
        "self-start max-md:min-h-10",
        writeup && "border-input"
      )}
    >
      {!writeup && <PencilIcon data-icon="inline-start" />}
      {writeup ? text.readSaved : text.writeNew}
    </Link>
  )
}
