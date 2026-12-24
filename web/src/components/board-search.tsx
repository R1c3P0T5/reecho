import { type Ref, useEffect, useRef, useState } from "react"

import { Input } from "@/components/ui/input"
import { useText } from "@/i18n/language"

// Safari refuses more than 100 address changes in 30 seconds.
const typingPauseMs = 300

type Props = {
  ref: Ref<HTMLInputElement>
  value: string
  onChange: (value: string) => void
}

export function BoardSearch({ ref, value, onChange }: Props) {
  const text = useText()
  const [typed, setTyped] = useState(value)
  const [known, setKnown] = useState(value)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // The address also changes by Back and by clearing the filters.
  if (value !== known) {
    setKnown(value)
    setTyped(value)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  function type(next: string) {
    setTyped(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setKnown(next)
      onChange(next)
    }, typingPauseMs)
  }

  return (
    <Input
      ref={ref}
      type="text"
      enterKeyHint="search"
      autoComplete="off"
      spellCheck={false}
      aria-label={text.searchChallenges}
      placeholder={text.searchChallenges}
      value={typed}
      onChange={(event) => type(event.target.value)}
      className="md:w-52"
    />
  )
}
