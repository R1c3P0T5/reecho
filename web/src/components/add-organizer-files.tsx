import { Form } from "@base-ui/react/form"
import { useState } from "react"

import type { FullChallenge } from "@/api"
import { FormActions } from "@/components/form-actions"
import { OrganizerFilesField } from "@/components/organizer-files-field"
import { UntrustedText } from "@/components/untrusted-text"
import { useAddOrganizerFiles } from "@/hooks/use-add-organizer-files"
import { useUnsavedInput } from "@/hooks/use-unsaved-input"
import { useText } from "@/i18n/language"
import { type PickedFile, refusalBeforeSending } from "@/uploads"

type Props = { challenge: FullChallenge; onDone: () => void }

/** All that a member can change of a challenge from CTFd. */
export function AddOrganizerFiles({ challenge, onDone }: Props) {
  const text = useText()
  const addFiles = useAddOrganizerFiles()
  const [files, setFiles] = useState<PickedFile[]>([])
  useUnsavedInput(() => files.length > 0)
  return (
    <Form
      onFormSubmit={() => {
        if (files.some(refusalBeforeSending)) return
        addFiles(challenge, files)
        onDone()
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h1 className="wrap-anywhere font-semibold text-xl leading-7">
          <UntrustedText>{challenge.name}</UntrustedText>
        </h1>
        <p className="text-muted-foreground">{text.fromCtfdDetails}</p>
      </div>
      <OrganizerFilesField
        attachments={challenge.attachments.filter(
          ({ source }) => source === "challenge"
        )}
        files={files}
        onChange={setFiles}
        takesVersions={false}
      />
      <FormActions
        submitLabel={text.save}
        pendingLabel={text.saving}
        pending={false}
      />
    </Form>
  )
}
