import { useText } from "@/i18n/language"

/** Stands above the last known content of a challenge that is gone. */
export function ChallengeDeleted() {
  const text = useText()
  return (
    <p role="alert" className="text-destructive">
      {text.challengeGone}
    </p>
  )
}
