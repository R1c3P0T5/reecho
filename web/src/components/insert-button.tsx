import { Button } from "@/components/ui/button"
import { useEditTarget } from "@/hooks/use-edit-target"
import { useText } from "@/i18n/language"
import type { MakeEdit } from "@/markdown-edits"

type Props = {
  /** What goes into the text, for those who do not see what is beside the button. */
  name: string
  edit: MakeEdit
}

export function InsertButton({ name, edit }: Props) {
  const text = useText().writeup
  const applyEdit = useEditTarget()
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={text.insertNamed(name)}
      className="-mr-2.5 shrink-0 max-md:min-h-10"
      onClick={() => applyEdit(edit)}
    >
      {text.insert}
    </Button>
  )
}
