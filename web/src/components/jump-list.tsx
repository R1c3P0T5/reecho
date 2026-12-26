import { Autocomplete } from "@base-ui/react/autocomplete"
import { SearchIcon, XIcon } from "lucide-react"
import { type Ref, useState } from "react"
import { useMatch } from "react-router"

import type { BoardChallenge } from "@/api"
import { JumpOption } from "@/components/jump-option"
import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
import { useText } from "@/i18n/language"
import { jumpOrder, matchingChallenges } from "@/jump-to-challenge"
import { serverNow } from "@/server-clock"

type Props = {
  ref: Ref<HTMLInputElement>
  challenges: BoardChallenge[]
  userId: string
  onChoose: (challengeId: string) => void
}

/** The search field and the challenges that match it. */
export function JumpList({ ref, challenges, userId, onChoose }: Props) {
  const text = useText()
  const currentId = useMatch("/challenges/:challenge/*")?.params.challenge
  const [query, setQuery] = useState("")
  // Kept from opening, so that a live change does not move another challenge under the highlight.
  const [places] = useState(
    () =>
      new Map(
        jumpOrder(challenges, userId, serverNow()).map(({ id }, at) => [id, at])
      )
  )
  const placeOf = ({ id }: BoardChallenge) => places.get(id) ?? places.size
  const matches = matchingChallenges(
    challenges.toSorted((a, b) => placeOf(a) - placeOf(b)),
    query
  )

  return (
    <Autocomplete.Root
      open
      inline
      autoHighlight="always"
      keepHighlight
      filter={null}
      items={matches}
      value={query}
      onValueChange={(value, { reason }) => {
        // A chosen name would filter the list while the dialog closes.
        if (reason !== "item-press") setQuery(value)
      }}
      itemToStringValue={(challenge: BoardChallenge) => challenge.name}
    >
      <div className="flex items-center gap-2 border-b pr-2 pl-4">
        <SearchIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
        <Autocomplete.Input
          ref={ref}
          enterKeyHint="go"
          autoComplete="off"
          spellCheck={false}
          aria-label={text.jump.title}
          placeholder={text.searchChallenges}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
        />
        {/* A touch screen has no Escape key. */}
        <DialogClose
          render={
            <Button variant="ghost" size="icon-lg" aria-label={text.close} />
          }
        >
          <XIcon />
        </DialogClose>
      </div>
      <Autocomplete.Empty className="px-4 py-3 text-muted-foreground empty:hidden">
        {challenges.length === 0 ? text.noChallenges : text.jump.none}
      </Autocomplete.Empty>
      <Autocomplete.List className="max-h-[min(24rem,60dvh)] scroll-py-1 overflow-y-auto p-1 empty:hidden">
        {(challenge: BoardChallenge) => (
          <JumpOption
            key={challenge.id}
            challenge={challenge}
            isCurrent={challenge.id === currentId}
            onChoose={() => onChoose(challenge.id)}
          />
        )}
      </Autocomplete.List>
    </Autocomplete.Root>
  )
}
