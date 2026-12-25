import { isGone, type Membership } from "@/api"
import { UntrustedText } from "@/components/untrusted-text"
import { WhenLoaded } from "@/components/when-loaded"
import type { Loaded } from "@/loaded"

type Props = {
  team: Membership
  loaded: Loaded<unknown>
  onRetry: () => void
}

/** Stands for what a team has not given: nothing once it has, or once it is gone. */
export function TeamLoad({ team, loaded, onRetry }: Props) {
  if (loaded.state === "loaded") return null
  if (loaded.state === "failed" && isGone(loaded.failure)) return null
  return (
    <div className="flex flex-col gap-1 py-2">
      <p className="wrap-anywhere font-medium">
        <UntrustedText>{team.name}</UntrustedText>
      </p>
      <WhenLoaded loaded={loaded} onRetry={onRetry}>
        {() => null}
      </WhenLoaded>
    </div>
  )
}
