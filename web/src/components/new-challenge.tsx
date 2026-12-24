import { PlusIcon } from "lucide-react"
import { useRef, useState } from "react"

import type { Challenge, ChallengeDetails } from "@/api"
import { categoriesOf } from "@/categories"
import { ChallengeForm } from "@/components/challenge-form"
import { FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { cardOrHeading } from "@/hooks/use-card-focus"
import { useLateFailure } from "@/hooks/use-late-failure"
import { useText } from "@/i18n/language"

type Props = {
  challenges: Challenge[]
  onCreate: (details: ChallengeDetails) => Promise<Challenge>
}

export function NewChallenge({ challenges, onCreate }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const takeOverLate = useLateFailure()
  const created = useRef<string>(undefined)

  async function create(details: ChallengeDetails) {
    try {
      created.current = (await onCreate(details)).id
      setOpen(false)
    } catch (error) {
      if (!takeOverLate(details, error)) throw error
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
        <ChallengeForm
          categories={categoriesOf(challenges)}
          submitLabel={text.create}
          pendingLabel={text.creating}
          onSubmit={create}
        />
      </FormDialog>
    </>
  )
}
