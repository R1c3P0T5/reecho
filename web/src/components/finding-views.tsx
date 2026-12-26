import { useLayoutEffect, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router"

import type { Finding, FindingDetails, FullChallenge } from "@/api"
import { FindingMap } from "@/components/finding-map"
import { Findings } from "@/components/findings"
import { NewFinding } from "@/components/new-finding"
import { NewFindingButton } from "@/components/new-finding-button"
import { SegmentedChoice } from "@/components/segmented-choice"
import { linkedFinding } from "@/findings"
import { useText } from "@/i18n/language"
import { storeChoice, storedChoice } from "@/stored-choice"

const views = ["list", "map"] as const
type View = (typeof views)[number]

const key = "finding-view"

type Props = {
  challenge: FullChallenge
  onAdd: (details: FindingDetails) => Promise<Finding>
}

/** The findings as a list, or as what led to what. */
export function FindingViews({ challenge, onAdd }: Props) {
  const text = useText()
  const { search, hash, state } = useLocation()
  const navigate = useNavigate()
  const [chosen, setChosen] = useState<View>(
    () => storedChoice(key, views) ?? "list"
  )
  // A link to a finding leads to it in the list.
  const isLinked = linkedFinding(challenge.findings, hash) !== undefined
  const view = isLinked ? "list" : chosen

  const root = useRef<HTMLDivElement>(null)
  const wasChosen = useRef(false)
  // Each view has its own choice, so the one that had the focus is gone or hidden.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the other view is there
  useLayoutEffect(() => {
    if (!wasChosen.current) return
    wasChosen.current = false
    // The hidden list comes after the map.
    root.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus()
  }, [view])

  function show(next: View) {
    setChosen(next)
    storeChoice(key, next)
    if (isLinked) navigate({ search }, { replace: true, state })
  }

  const viewChoice = (
    <SegmentedChoice
      label={text.findingMap.view}
      value={view}
      choices={views}
      labelOf={(each) =>
        each === "map" ? text.findingMap.name : text.findingList
      }
      onChange={(next) => {
        wasChosen.current = true
        show(next)
      }}
    />
  )
  const [hasListed, setHasListed] = useState(false)
  if (view === "list" && !hasListed) setHasListed(true)
  const [isAdding, setIsAdding] = useState(false)

  function addFromMap() {
    show("list")
    setIsAdding(true)
  }

  return (
    <div ref={root}>
      {view === "map" && (
        <FindingMap
          challenge={challenge}
          viewChoice={viewChoice}
          newFinding={<NewFindingButton onClick={addFromMap} />}
        />
      )}
      {/* The hidden list keeps what is typed in its forms. */}
      {hasListed && (
        <div hidden={view === "map"}>
          <Findings
            findings={challenge.findings}
            viewChoice={viewChoice}
            newFinding={
              <NewFinding
                findings={challenge.findings}
                isOpen={isAdding}
                onOpenChange={setIsAdding}
                onAdd={onAdd}
              />
            }
          />
        </div>
      )}
    </div>
  )
}
