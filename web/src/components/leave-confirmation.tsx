import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

type Props = {
  open: boolean
  title: string
  /** What is lost or goes on after leaving. */
  consequence: string
  stayLabel: string
  leaveLabel: string
  onStay: () => void
  onLeave: () => void
}

/** Asks before the user leaves something unfinished. */
export function LeaveConfirmation({
  open,
  title,
  consequence,
  stayLabel,
  leaveLabel,
  onStay,
  onLeave,
}: Props) {
  return (
    <AlertDialog open={open} onOpenChange={(open) => !open && onStay()}>
      <AlertDialogContent className="p-6 text-sm">
        <div className="flex flex-col gap-2">
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-pretty">
            {consequence}
          </AlertDialogDescription>
        </div>
        <div className="flex justify-end gap-2">
          <AlertDialogCancel size="lg" className="border-input">
            {stayLabel}
          </AlertDialogCancel>
          <Button size="lg" onClick={onLeave}>
            {leaveLabel}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
