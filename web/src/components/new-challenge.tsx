import { PlusIcon } from "lucide-react"
import { useState } from "react"

import type { Challenge, ChallengeDetails } from "@/api"
import { categoriesOf, knownCategory } from "@/categories"
import { ChallengeForm } from "@/components/challenge-form"
import { TitledDialog } from "@/components/titled-dialog"
import { Button } from "@/components/ui/button"
import { cardHandleId } from "@/hooks/use-card-focus"
import { useItemToFocus } from "@/hooks/use-item-to-focus"
import { useText } from "@/i18n/language"

type Props = {
  challenges: Challenge[]
  onCreate: (details: ChallengeDetails) => Promise<Challenge>
}

export function NewChallenge({ challenges, onCreate }: Props) {
  const text = useText()
  const [open, setOpen] = useState(false)
  const { setItemToFocus, takeItemToFocus } = useItemToFocus()
  const categories = categoriesOf(challenges)

  async function create(details: ChallengeDetails) {
    const category = knownCategory(details.category.trim(), categories)
    const { id } = await onCreate({ ...details, category })
    setItemToFocus(cardHandleId(id))
    setOpen(false)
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
        elementToFocus={takeItemToFocus}
        className="sm:max-w-2xl"
      >
        <ChallengeForm categories={categories} onSubmit={create} />
      </TitledDialog>
    </>
  )
}
