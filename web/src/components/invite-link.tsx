import { CopyField } from "@/components/copy-field"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogDescription } from "@/components/ui/dialog"
import { useText } from "@/i18n/language"

export function InviteLink({ token }: { token: string }) {
  const text = useText()
  return (
    <div className="flex flex-col gap-4">
      <DialogDescription className="text-pretty">
        {text.inviteCreated.detail}
      </DialogDescription>
      <CopyField
        label={text.inviteCreated.link}
        // The fragment never reaches a server or its log.
        value={`${location.origin}/invite#${token}`}
      />
      <DialogClose render={<Button size="lg" className="self-end" />}>
        {text.done}
      </DialogClose>
    </div>
  )
}
