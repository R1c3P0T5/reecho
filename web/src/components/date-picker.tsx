import { CalendarIcon } from "lucide-react"
import { useState } from "react"
import { enUS } from "react-day-picker/locale/en-US"
import { zhTW } from "react-day-picker/locale/zh-TW"

import { CalendarDay } from "@/components/calendar-day"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useLanguage } from "@/i18n/language"

const locales = { en: enUS, "zh-TW": zhTW }

type Props = {
  label: string
  date?: Date
  onPick: (date: Date) => void
  /** Where the focus goes on closing. */
  elementToFocus: () => HTMLElement | null
}

export function DatePicker({ label, date, onPick, elementToFocus }: Props) {
  const { language } = useLanguage()
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            className="absolute inset-y-0 right-0 h-full"
          />
        }
      >
        <CalendarIcon />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={label}
        initialFocus={false}
        finalFocus={elementToFocus}
        className="w-auto p-0"
      >
        <Calendar
          mode="single"
          autoFocus
          className="max-md:[--cell-size:--spacing(10)]"
          required
          components={{ DayButton: CalendarDay }}
          locale={locales[language]}
          weekStartsOn={0}
          selected={date}
          defaultMonth={date}
          onSelect={(picked) => {
            onPick(picked)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
