import type { Challenge } from "@/api"
import { enteredFields } from "@/hooks/use-late-failure"
import { useViewer } from "@/hooks/use-viewer"
import type { Text } from "@/i18n/en"
import { addUploads, type PickedFile } from "@/uploads"

/** Starts the uploads of a challenge. Its page shows them, and keeps those that fail for another try. */
export function useAddOrganizerFiles() {
  const viewer = useViewer()
  return (
    { id, name }: Challenge,
    files: PickedFile[],
    { firstVersion }: { firstVersion?: boolean } = {}
  ) =>
    addUploads(
      {
        userId: viewer.id,
        challenge: { id, name },
        source: "challenge",
        firstVersion,
      },
      files
    )
}

/** For a notice about a challenge that was not saved, whose chosen files are not uploaded. */
export const chosenFiles = (files: PickedFile[], text: Text) =>
  enteredFields([
    [
      text.attachments.titles.challenge,
      files.map(({ file }) => file.name).join(", "),
    ],
  ])
