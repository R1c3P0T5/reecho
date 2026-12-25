import { useState } from "react"
import { useBlocker } from "react-router"
import { LeaveConfirmation } from "@/components/leave-confirmation"
import { useUploads } from "@/hooks/use-uploads"
import { useText } from "@/i18n/language"
import { isUnderWay } from "@/uploads"

/** Asks before the user leaves a challenge to which files are on their way. */
export function UploadLeaveQuestion({ challengeId }: { challengeId: string }) {
  const isUploading = useUploads().some(
    (upload) => upload.challenge.id === challengeId && isUnderWay(upload)
  )
  const [hasUploaded, setHasUploaded] = useState(false)
  if (isUploading && !hasUploaded) setHasUploaded(true)
  // A router takes one blocker, so none exists before there is something to ask. An open question outlives the uploads.
  return hasUploaded && <Question isUploading={isUploading} />
}

function Question({ isUploading }: { isUploading: boolean }) {
  const text = useText().attachments.leave
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isUploading && currentLocation.pathname !== nextLocation.pathname
  )
  return (
    <LeaveConfirmation
      open={blocker.state === "blocked"}
      title={text.title}
      consequence={text.consequence}
      stayLabel={text.stay}
      leaveLabel={text.leave}
      onStay={() => blocker.reset?.()}
      onLeave={() => blocker.proceed?.()}
    />
  )
}
