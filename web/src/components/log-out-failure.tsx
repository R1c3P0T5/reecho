import type { RequestError } from "@/api"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { describeFailure } from "@/i18n/describe-failure"
import { useText } from "@/i18n/language"

type Props = {
  failure: RequestError
  onRetry: () => void
  onClose: () => void
}

export function LogOutFailure({ failure, onRetry, onClose }: Props) {
  const text = useText()
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent showCloseButton={false}>
        <DialogTitle>{text.logOutFailed}</DialogTitle>
        <DialogDescription className="wrap-anywhere">
          {describeFailure(failure, text)}
        </DialogDescription>
        <div className="flex justify-end gap-2">
          <DialogClose
            render={
              <Button variant="outline" size="lg" className="border-input" />
            }
          >
            {text.close}
          </DialogClose>
          <Button size="lg" onClick={onRetry}>
            {text.retry}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
