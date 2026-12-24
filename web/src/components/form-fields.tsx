import { type ReactNode, useLayoutEffect, useRef } from "react"

type Props = {
  /** Whether the form is being sent. */
  pending: boolean
  children: ReactNode
}

/** Holds the fields of a form. They take no input while it is sent, because that text would be lost. */
export function FormFields({ pending, children }: Props) {
  const fields = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = fields.current
    if (!pending || !element?.contains(document.activeElement)) return
    element
      .closest("form")
      ?.querySelector<HTMLElement>("[type=submit]")
      ?.focus()
  }, [pending])

  return (
    <div ref={fields} inert={pending} className="flex flex-col gap-4">
      {children}
    </div>
  )
}
