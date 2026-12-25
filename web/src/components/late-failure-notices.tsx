import { type ReactNode, useContext, useRef, useState } from "react"

import { EnteredInput } from "@/components/entered-input"
import { LateFailureCard } from "@/components/late-failure-card"
import type { NoticeProps } from "@/components/notice-card"
import { NoticePortal } from "@/components/notice-stack"
import { Button } from "@/components/ui/button"
import { UploadFailureCard } from "@/components/upload-failure-card"
import {
  type EnteredInput as Input,
  LateFailureContext,
} from "@/hooks/use-late-failure"
import { useUploads } from "@/hooks/use-uploads"
import { useText } from "@/i18n/language"

type CardProps = Pick<NoticeProps, "role" | "elementToFocus">
type Failure = { key: string; card: (props: CardProps) => ReactNode }

/** Tells which changes and uploads failed after the user had left the form or the page. */
export function LateFailureNotices() {
  const { failures, dismiss } = useContext(LateFailureContext)
  // The newest failures can push out the card whose input the user reads.
  const [shown, setShown] = useState<{ input: Input; button: HTMLElement }>()
  const [showsInput, setShowsInput] = useState(false)
  const uploads = useUploads().filter((upload) => upload.unnoticed)
  const cards = failures.toReversed().map(
    (failure): Failure => ({
      key: String(failure.id),
      card: (props) => (
        <LateFailureCard
          {...props}
          change={failure}
          onDismiss={() => dismiss(failure.id)}
          onShowInput={(input, button) => {
            setShown({ input, button })
            setShowsInput(true)
          }}
        />
      ),
    })
  )
  if (uploads.length > 0) {
    cards.unshift({
      key: "uploads",
      card: (props) => <UploadFailureCard {...props} uploads={uploads} />,
    })
  }
  return (
    <>
      {cards.length > 0 && <FailureList failures={cards} />}
      {shown && (
        <EnteredInput
          input={shown.input}
          open={showsInput}
          onClose={() => setShowsInput(false)}
          elementToFocus={() =>
            shown.button.isConnected ? shown.button : pageHeading()
          }
        />
      )}
    </>
  )
}

const pageHeading = () => document.querySelector<HTMLElement>("main h1")

const shownAtFirst = 2

/** The first failures, and the others on request, because all of them would cover the page. */
function FailureList({ failures }: { failures: Failure[] }) {
  const text = useText()
  const list = useRef<HTMLUListElement>(null)
  const [showsAll, setShowsAll] = useState(false)
  const shown = showsAll ? failures : failures.slice(0, shownAtFirst)
  const hiddenCount = failures.length - shownAtFirst
  return (
    <NoticePortal>
      <div className="flex flex-col gap-2">
        <ul
          ref={list}
          className="flex max-h-[40dvh] flex-col gap-2 overflow-y-auto *:shrink-0"
        >
          {shown.map(({ key, card }, index) => (
            <li key={key}>
              {card({
                // The user asked for the others.
                role: index < shownAtFirst ? "alert" : undefined,
                elementToFocus: () =>
                  list.current?.querySelector("button") ?? pageHeading(),
              })}
            </li>
          ))}
        </ul>
        {hiddenCount > 0 && (
          <Button
            variant="outline"
            aria-expanded={showsAll}
            className="self-center border-input shadow-xl"
            onClick={() => setShowsAll(!showsAll)}
          >
            {showsAll
              ? text.dashboard.showLess
              : text.moreFailures(hiddenCount)}
          </Button>
        )}
      </div>
    </NoticePortal>
  )
}
