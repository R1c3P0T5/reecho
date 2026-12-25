import { useLeaveCheck } from "@/hooks/use-leave-check"
import { useUploads } from "@/hooks/use-uploads"
import { isUnderWay } from "@/uploads"

/** Makes leaving a challenge ask while its files are on their way. */
export function useUploadLeaveCheck(challengeId: string) {
  const isUploading = useUploads().some(
    (upload) => upload.challenge.id === challengeId && isUnderWay(upload)
  )
  useLeaveCheck({
    subject: "upload",
    isHeld: (staysOnPath) => !staysOnPath && isUploading,
  })
}
