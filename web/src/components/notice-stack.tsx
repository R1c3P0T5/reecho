import { createContext, type ReactNode, useContext, useState } from "react"
import { createPortal } from "react-dom"

const StackElement = createContext<HTMLElement | null>(null)

/** Shows the notices of its content at the bottom of the page, one above the other. */
export function NoticeStack({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<HTMLElement | null>(null)
  return (
    <StackElement value={stack}>
      {children}
      <div
        ref={setStack}
        className="pointer-events-none fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-112 flex-col gap-2 *:pointer-events-auto"
      />
    </StackElement>
  )
}

export function NoticePortal({ children }: { children: ReactNode }) {
  const stack = useContext(StackElement)
  return stack && createPortal(children, stack)
}
