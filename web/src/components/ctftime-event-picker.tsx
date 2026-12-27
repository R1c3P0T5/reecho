import { type FormEvent, useEffect } from "react"
import { useNavigate } from "react-router"

import type { ListedCTFtimeEvent } from "@/api"
import { ButtonLink } from "@/components/button-link"
import { CTFtimeEventGroups } from "@/components/ctftime-event-groups"
import { CTFtimeEventLink } from "@/components/ctftime-event-link"
import { Input } from "@/components/ui/input"
import { WhenLoaded } from "@/components/when-loaded"
import { namedEvent } from "@/ctftime-address"
import { useText } from "@/i18n/language"
import type { Loaded } from "@/loaded"

export const byHandLinkId = "fill-by-hand"

const matches = (event: ListedCTFtimeEvent, words: string) =>
  [event.name, event.location, ...event.organizers].some((value) =>
    value.toLowerCase().includes(words)
  )

type Props = {
  teamId: string
  events: Loaded<ListedCTFtimeEvent[]>
  onRetry: () => void
  filter: string
  onFilterChange: (filter: string) => void
  /** The link that the user left the list by. */
  focusId?: string
}

/** Chooses the event that a new competition takes its values from, or none. */
export function CTFtimeEventPicker({
  teamId,
  events,
  onRetry,
  filter,
  onFilterChange,
  focusId,
}: Props) {
  const text = useText()
  const navigate = useNavigate()
  const named = namedEvent(filter)
  const words = filter.trim().toLowerCase()

  useEffect(() => {
    if (focusId) document.getElementById(focusId)?.focus()
  }, [focusId])

  // An address names one event, a number can also be a part of a name.
  const shownOf = (all: ListedCTFtimeEvent[]) =>
    all.filter(
      (event) =>
        event.number === named?.number ||
        (!named?.isAddress && matches(event, words))
    )
  const isListed =
    events.state === "loaded" &&
    events.value.some((event) => event.number === named?.number)

  function chooseNamed(submitted: FormEvent) {
    submitted.preventDefault()
    if (named) {
      navigate(
        { search: `?event=${named.number}` },
        { state: { fromList: true } }
      )
    }
  }

  return (
    <>
      <search>
        <form
          onSubmit={chooseNamed}
          className="flex flex-wrap items-center gap-2"
        >
          <Input
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label={text.ctftime.filter}
            placeholder={text.ctftime.filter}
            value={filter}
            onChange={(event) => onFilterChange(event.target.value)}
            className="min-w-56 flex-1"
          />
          <ButtonLink
            id={byHandLinkId}
            to={{ search: "?manual" }}
            state={{ fromList: true }}
            size="default"
          >
            {text.ctftime.byHand}
          </ButtonLink>
        </form>
      </search>
      {named && !isListed && (
        <p className="border-y py-2">
          <CTFtimeEventLink number={named.number}>
            {text.ctftime.eventNumber(named.number)}
          </CTFtimeEventLink>
        </p>
      )}
      <WhenLoaded
        loaded={events}
        onRetry={onRetry}
        className="flex min-w-0 flex-col gap-8"
        // Where the first cards will be, below the title of their group.
        loadingClassName="mt-10 min-h-40 justify-center rounded-md border"
      >
        {(all) => {
          const shown = shownOf(all)
          if (shown.length > 0) {
            return <CTFtimeEventGroups events={shown} teamId={teamId} />
          }
          return (
            !named && (
              <p role="status" className="text-muted-foreground">
                {all.length === 0 ? text.ctftime.none : text.ctftime.noMatch}
              </p>
            )
          )
        }}
      </WhenLoaded>
    </>
  )
}
