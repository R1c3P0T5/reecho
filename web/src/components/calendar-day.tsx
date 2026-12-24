import { type ComponentProps, useEffect, useRef } from "react"

import { CalendarDayButton } from "@/components/ui/calendar"

/** Follows the arrow keys, which CalendarDayButton alone does not. */
export function CalendarDay(props: ComponentProps<typeof CalendarDayButton>) {
  const button = useRef<HTMLButtonElement>(null)
  const { focused } = props.modifiers

  useEffect(() => {
    if (focused) button.current?.focus()
  }, [focused])

  // CalendarDayButton passes the ref on, but its type does not name it.
  const withRef = { ...props, ref: button }
  return <CalendarDayButton {...withRef} />
}
