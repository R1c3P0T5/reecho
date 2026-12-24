import { Field } from "@base-ui/react/field"
import { Fieldset } from "@base-ui/react/fieldset"
import { useState } from "react"

import { type CloseReason, closeReasons, type Finding } from "@/api"
import { FindingField } from "@/components/finding-field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useText } from "@/i18n/language"

type Props = {
  /** The findings that this one can be a duplicate of. */
  originals: Finding[]
}

export function CloseReasonFields({ originals }: Props) {
  const text = useText()
  const [reason, setReason] = useState<CloseReason>("dead_end")
  const offered = closeReasons.filter(
    (each) => each !== "duplicate" || originals.length > 0
  )
  return (
    <>
      <Field.Root name="reason">
        <Fieldset.Root
          render={
            <RadioGroup
              value={reason}
              onValueChange={(value) => setReason(value as CloseReason)}
            />
          }
        >
          <Fieldset.Legend className="mb-2 font-medium">
            {text.closeReason}
          </Fieldset.Legend>
          {offered.map((each) => (
            <Field.Item key={each}>
              <Field.Label
                render={
                  <Label className="items-start font-normal leading-5 max-md:min-h-10" />
                }
              >
                <RadioGroupItem value={each} className="mt-0.5" />
                <span>
                  {text.closeReasons[each]}
                  <span className="block text-muted-foreground">
                    {text.closeReasonMeanings[each]}
                  </span>
                </span>
              </Field.Label>
            </Field.Item>
          ))}
        </Fieldset.Root>
      </Field.Root>
      {reason === "duplicate" && (
        <FindingField
          name="duplicate_of"
          label={text.original}
          findings={originals}
          missing={text.originalMissing}
        />
      )}
    </>
  )
}
