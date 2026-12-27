import { PlusIcon } from "lucide-react"
import { useRef } from "react"

import { ProfileLinkField } from "@/components/profile-link-field"
import { Button } from "@/components/ui/button"
import { useText } from "@/i18n/language"
import {
  type EnteredAddress,
  enterAddress,
  maxProfileLinks,
  sameLinkNumber,
} from "@/profile-links"

type Props = {
  links: EnteredAddress[]
  onChange: (links: EnteredAddress[]) => void
}

export function ProfileLinksField({ links, onChange }: Props) {
  const text = useText()
  const addButton = useRef<HTMLButtonElement>(null)
  const addedKey = useRef<number>(undefined)
  const isFull = links.length >= maxProfileLinks

  function add() {
    const link = enterAddress()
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
    <fieldset className="min-w-0">
      <legend className="mb-2 font-medium">{text.profile.links}</legend>
      {links.length > 0 && (
        <ul className="mb-2 flex flex-col gap-2">
          {links.map((link, index) => (
            <li key={link.key}>
              <ProfileLinkField
                number={index + 1}
                name={`link-${link.key}`}
                address={link.address}
                sameAs={sameLinkNumber(links, index)}
                inputRef={(input) => focusAdded(link.key, input)}
                onChange={(address) =>
                  onChange(
                    links.map((other) =>
                      other.key === link.key ? { ...other, address } : other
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
          variant="secondary"
          size="sm"
          className="max-md:h-10"
          disabled={isFull}
          focusableWhenDisabled
          onClick={add}
        >
          <PlusIcon data-icon="inline-start" />
          {text.addLink}
        </Button>
        {isFull && (
          <p className="text-muted-foreground">
            {text.profile.linkLimit(maxProfileLinks)}
          </p>
        )}
      </div>
    </fieldset>
  )
}
