import { PlusIcon } from "lucide-react"
import { useRef, useState } from "react"

import type { Challenge, ChallengeDetails } from "@/api"
import { categoriesOf } from "@/categories"
import { ChallengeForm } from "@/components/challenge-form"
import { FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { challengeFields, namesOf } from "@/edits"
import {
  chosenFiles,
  useAddOrganizerFiles,
} from "@/hooks/use-add-organizer-files"
import { cardOrHeading } from "@/hooks/use-card-focus"
import { enteredFields, useLateFailure } from "@/hooks/use-late-failure"
import { useText } from "@/i18n/language"
import type { PickedFile } from "@/uploads"

type Props = {
  challenges: Challenge[]
  onCreate: (details: ChallengeDetails) => Promise<Challenge>
}

export function NewChallenge({ challenges, onCreate }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const takeOverLate = useLateFailure()
  const addFiles = useAddOrganizerFiles()
  const created = useRef<string>(undefined)

  async function create(details: ChallengeDetails, files: PickedFile[]) {
    try {
      const challenge = await onCreate(details)
      created.current = challenge.id
      // The challenge is complete without them, and a notice tells of one that fails.
      addFiles(challenge, files, { firstVersion: true })
      setOpen(false)
    } catch (error) {
      const isLate = takeOverLate(details, error, undefined, (text) => [
        ...enteredFields(
          namesOf(challengeFields).map((name) => [text[name], details[name]])
        ),
        ...chosenFiles(files, text),
      ])
      if (!isLate) throw error
    }
  }

  /** Forgets the card, so that a cancelled dialog later does not focus it again. */
  function takeCreatedCard() {
    const id = created.current
    created.current = undefined
    return id ? cardOrHeading(id) : null
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        {text.newChallenge}
      </Button>
      <FormDialog
        title={text.newChallenge}
        open={open}
        onOpenChange={setOpen}
        elementToFocus={takeCreatedCard}
        className="sm:max-w-2xl"
      >
        <DraftedChallenge
          categories={categoriesOf(challenges)}
          onSubmit={create}
        />
      </FormDialog>
    </>
  )
}

type DraftedProps = {
  categories: string[]
  onSubmit: (details: ChallengeDetails, files: PickedFile[]) => Promise<void>
}

/** Starts anew each time the dialog opens. */
function DraftedChallenge({ categories, onSubmit }: DraftedProps) {
  const text = useText()
  const [files, setFiles] = useState<PickedFile[]>([])
  return (
    <ChallengeForm
      categories={categories}
      submitLabel={text.create}
      pendingLabel={text.creating}
      files={files}
      onFilesChange={setFiles}
      onSubmit={(details) => onSubmit(details, files)}
    />
  )
}
