import { SquareCheckIcon, SquareIcon } from "lucide-react"

import { useText } from "@/i18n/language"

export function TaskState({ done }: { done: boolean }) {
  const text = useText().markdown
  const Icon = done ? SquareCheckIcon : SquareIcon
  return (
    <Icon
      role="img"
      aria-label={done ? text.done : text.notDone}
      className="mr-1 -ml-5 inline size-4 align-[-0.1875em]"
    />
  )
}
