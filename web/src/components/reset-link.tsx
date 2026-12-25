import { CopyField } from "@/components/copy-field"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogDescription } from "@/components/ui/dialog"
import { useText } from "@/i18n/language"

export function ResetLink({ token }: { token: string }) {
  const text = useText()
  return (
    <div className="flex flex-col gap-4">
      <DialogDescription className="text-pretty">
        {text.users.resetLink.created}
      </DialogDescription>
      <CopyField
        label={text.users.resetLink.link}
        // The fragment never reaches a server or its log.
        value={`${location.origin}/reset-password#${token}`}
      />
      <DialogClose render={<Button size="lg" className="self-end" />}>
        {text.done}
      </DialogClose>
    </div>
  )
}
