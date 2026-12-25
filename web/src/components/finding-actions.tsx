import { MessageSquareIcon, PencilIcon } from "lucide-react"
import { useEffect } from "react"

import type { Finding } from "@/api"
import { ActionsMenu } from "@/components/actions-menu"
import { ChallengeFieldset } from "@/components/challenge-fieldset"
import { Button } from "@/components/ui/button"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { WorkOnFinding } from "@/components/work-on-finding"
import { findingLabel } from "@/findings"
import { useFindingControl } from "@/hooks/use-finding-control"
import { useFrozenValue } from "@/hooks/use-frozen-value"
import { useText } from "@/i18n/language"
import { judgementIcons, judgementsOf } from "@/judgements"

/** The next step of a finding as a button, and its other actions in a menu. */
export function FindingActions({ finding }: { finding: Finding }) {
  const text = useText()
  const {
    edit,
    judge,
    openCommentForms,
    toggleCommentForm,
    menuFinding,
    openMenu,
    closeMenu,
  } = useFindingControl()
  const { number } = finding
  // Neither the button nor the items may change under the pointer.
  const shown = useFrozenValue(finding, menuFinding === number)
  // The menu goes with the actions, and then does not say that it closed.
  useEffect(() => () => closeMenu(number), [closeMenu, number])

  const isUnjudged = shown.status === "open"
  const next = isUnjudged ? "confirm" : "comment"
  const judgements = judgementsOf[shown.status].filter((each) => each !== next)
  // Names what a closed form can give the focus back to.
  const inMenu = isUnjudged
    ? ["comment", "edit", ...judgements]
    : [...judgements]
  const comment = () => toggleCommentForm(shown)
  const isCommenting = openCommentForms.includes(number)

  return (
    <ChallengeFieldset className="-mx-2 -my-1 ml-auto flex shrink-0 items-center gap-x-1 text-muted-foreground">
      {/* One button for both, so that it keeps the focus when the status changes. */}
      <Button
        variant="ghost"
        size="sm"
        data-action={next}
        aria-expanded={isUnjudged ? undefined : isCommenting}
        onClick={isUnjudged ? () => judge(shown, "confirm") : comment}
      >
        {isUnjudged ? text.judgements.confirm.action : text.comment}
      </Button>
      <ActionsMenu
        itemName={findingLabel(shown, number)}
        size="icon-sm"
        action={inMenu.join(" ")}
        onOpenChange={(open) => open && openMenu(number)}
        onClosed={() => closeMenu(number)}
      >
        {isUnjudged && (
          <>
            <DropdownMenuItem onClick={comment}>
              <MessageSquareIcon />
              {text.comment}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => edit(shown)}>
              <PencilIcon />
              {text.edit}
            </DropdownMenuItem>
          </>
        )}
        {shown.status !== "closed" && <WorkOnFinding finding={shown} />}
        <DropdownMenuSeparator className="first:hidden" />
        {judgements.map((judgement) => {
          const Icon = judgementIcons[judgement]
          return (
            <DropdownMenuItem
              key={judgement}
              onClick={() => judge(shown, judgement)}
            >
              <Icon />
              {text.judgements[judgement].action}
            </DropdownMenuItem>
          )
        })}
      </ActionsMenu>
    </ChallengeFieldset>
  )
}
