import { PlusIcon } from "lucide-react"
import { useRef } from "react"

import { LinkFields } from "@/components/link-fields"
import { Button } from "@/components/ui/button"
import { type EnteredLink, enterLink, maxLinks } from "@/entered-links"
import { useText } from "@/i18n/language"

type Props = { links: EnteredLink[]; onChange: (links: EnteredLink[]) => void }

export function LinksField({ links, onChange }: Props) {
  const text = useText()
  const addButton = useRef<HTMLButtonElement>(null)
  const addedKey = useRef<number>(undefined)

  function add() {
    const link = enterLink()
    addedKey.current = link.key
    onChange([...links, link])
  }

  function remove(key: number) {
    addButton.current?.focus()
    onChange(links.filter((link) => link.key !== key))
  }

  function focusAdded(key: number, input: HTMLInputElement | null) {
    if (!input || key !== addedKey.current) return
    addedKey.current = undefined
    input.focus()
  }

  return (
    <fieldset className="@container flex min-w-0 flex-col gap-3">
      <legend className="sr-only">{text.moreLinks}</legend>
      {links.length > 0 && (
        <ul className="flex flex-col gap-4 @md:gap-2">
          {links.map((link, index) => (
            <li key={link.key}>
              <LinkFields
                link={link}
                number={index + 1}
                labelRef={(input) => focusAdded(link.key, input)}
                onChange={(changed) =>
                  onChange(
                    links.map((other) =>
                      other.key === link.key ? { ...other, ...changed } : other
                    )
                  )
                }
                onRemove={() => remove(link.key)}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          ref={addButton}
          variant="outline"
          className="border-input"
          disabled={links.length >= maxLinks}
          focusableWhenDisabled
          onClick={add}
        >
          <PlusIcon data-icon="inline-start" />
          {text.addLink}
        </Button>
        {links.length >= maxLinks && (
          <p className="text-muted-foreground">{text.linkLimit}</p>
        )}
      </div>
    </fieldset>
  )
}
