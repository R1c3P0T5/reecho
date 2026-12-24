import { PlusIcon } from "lucide-react"
import { useRef, useState } from "react"

import type { Challenge, ChallengeDetails } from "@/api"
import { categoriesOf, knownCategory } from "@/categories"
import { ChallengeForm } from "@/components/challenge-form"
import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { cardOrHeading } from "@/hooks/use-card-focus"
import { useText } from "@/i18n/language"

type Props = {
  challenges: Challenge[]
  onCreate: (details: ChallengeDetails) => Promise<Challenge>
}

export function NewChallenge({ challenges, onCreate }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const created = useRef<string>(undefined)
  const categories = categoriesOf(challenges)

  async function create(details: ChallengeDetails) {
    const category = knownCategory(details.category.trim(), categories)
    created.current = (await onCreate({ ...details, category })).id
    setOpen(false)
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
      <TitledDialog
        title={text.newChallenge}
        open={open}
        onOpenChange={setOpen}
        elementToFocus={takeCreatedCard}
        className="sm:max-w-2xl"
      >
        <ChallengeForm categories={categories} onSubmit={create} />
      </TitledDialog>
    </>
  )
}
